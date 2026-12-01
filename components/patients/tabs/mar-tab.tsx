"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import {
  ADMINISTRATION_STATUS_LABELS,
  canEditClinical,
  canManageAdmin,
  formatDateTime,
  formatNumber,
  formatTime,
  getAdministrationStatusBadgeClass,
  type AdministrationStatus,
  type MembershipRole,
} from "@/lib/clinical";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type OrderRow = Database["public"]["Tables"]["medication_orders"]["Row"];
type ScheduleRow = Database["public"]["Tables"]["medication_schedules"]["Row"];
type AdminRow =
  Database["public"]["Tables"]["medication_administrations"]["Row"];

type MarTabProps = {
  patientId: string;
  userId: string;
  role: MembershipRole | null;
  orders: OrderRow[];
  schedules: ScheduleRow[];
  administrations: AdminRow[];
  profileMap: Record<string, string>;
};

type BatchItemDraft = {
  key: string;
  selected: boolean;
  orderId: string;
  scheduleId: string | null;
  medicationName: string;
  specialInstructions: string | null;
  scheduledTime: string | null;
  status: AdministrationStatus;
  actualDose: string;
  doseUnit: string;
  reason: string;
};

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function isSameLocalDay(isoString: string, target: Date): boolean {
  const d = new Date(isoString);
  return (
    d.getFullYear() === target.getFullYear() &&
    d.getMonth() === target.getMonth() &&
    d.getDate() === target.getDate()
  );
}

function buildScheduledIsoForToday(timeStr: string): string {
  const [hours, minutes] = timeStr.split(":").map(Number);
  const d = new Date();
  d.setHours(hours || 0, minutes || 0, 0, 0);
  return d.toISOString();
}

function setTimeOnLocalInput(dateTimeInput: string, timeStr: string): string {
  const [datePart] = dateTimeInput.split("T");
  const [hours = "08", minutes = "00"] = timeStr.split(":");
  const baseDate = datePart || toLocalDateTimeInput(new Date()).split("T")[0];
  return `${baseDate}T${hours.padStart(2, "0")}:${minutes.padStart(2, "0")}`;
}

export function MarTab({
  patientId,
  userId,
  role,
  orders,
  schedules,
  administrations,
  profileMap,
}: MarTabProps) {
  const router = useRouter();
  const canEdit = canEditClinical(role);
  const isAdmin = canManageAdmin(role);

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [batchOpen, setBatchOpen] = useState(false);
  const [isBatchLoading, setIsBatchLoading] = useState(false);
  const [quickLoadingKey, setQuickLoadingKey] = useState<string | null>(null);
  const [slotLoadingTime, setSlotLoadingTime] = useState<string | null>(null);
  const [confirmQuickTarget, setConfirmQuickTarget] = useState<{
    sched: ScheduleRow;
    status: AdministrationStatus;
  } | null>(null);
  const [confirmSlotTarget, setConfirmSlotTarget] = useState<{
    slotTime: string;
    pendingItems: ScheduleRow[];
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [batchScheduledFor, setBatchScheduledFor] = useState(
    toLocalDateTimeInput(new Date()),
  );
  const [batchDefaultStatus, setBatchDefaultStatus] =
    useState<AdministrationStatus>("administered");
  const [batchNotes, setBatchNotes] = useState("");
  const [batchItems, setBatchItems] = useState<BatchItemDraft[]>([]);
  const [pickerValue, setPickerValue] = useState("");

  const orderMap = useMemo(
    () => new Map(orders.map((o) => [o.id, o])),
    [orders],
  );

  const today = new Date();
  const todayIsoWeekday = today.getDay() === 0 ? 7 : today.getDay();

  const todaysSchedules = useMemo(
    () =>
      schedules.filter((s) => {
        const order = orderMap.get(s.medication_order_id);
        return (
          s.is_active &&
          order?.status === "active" &&
          s.days_of_week.includes(todayIsoWeekday)
        );
      }),
    [schedules, orderMap, todayIsoWeekday],
  );

  const todaysLoggedBySchedule = useMemo(() => {
    const map = new Map<string, AdminRow>();
    const now = new Date();
    for (const a of administrations) {
      if (a.schedule_id && isSameLocalDay(a.scheduled_for, now)) {
        map.set(a.schedule_id, a);
      }
    }
    return map;
  }, [administrations]);

  const scheduleSlots = useMemo(() => {
    const groups = new Map<string, ScheduleRow[]>();
    for (const sched of todaysSchedules) {
      const normalized = sched.scheduled_time.slice(0, 5);
      const list = groups.get(normalized) ?? [];
      list.push(sched);
      groups.set(normalized, list);
    }
    return Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([time, items]) => ({ time, items }));
  }, [todaysSchedules]);

  const filteredAdmins =
    statusFilter === "all"
      ? administrations
      : administrations.filter((a) => a.status === statusFilter);

  const buildInitialBatchItems = (
    preselectScheduleIds?: Set<string>,
    preselectOrderIds?: Set<string>,
  ): BatchItemDraft[] => {
    const drafts: BatchItemDraft[] = [];
    const seenOrderIds = new Set<string>();

    for (const sched of todaysSchedules) {
      const order = orderMap.get(sched.medication_order_id);
      if (!order) continue;
      seenOrderIds.add(order.id);
      drafts.push({
        key: `sched:${sched.id}`,
        selected: preselectScheduleIds
          ? preselectScheduleIds.has(sched.id)
          : false,
        orderId: order.id,
        scheduleId: sched.id,
        medicationName: order.medication_name,
        specialInstructions: order.special_instructions,
        scheduledTime: sched.scheduled_time.slice(0, 5),
        status: "administered",
        actualDose: String(sched.dose_amount),
        doseUnit: sched.dose_unit,
        reason: "",
      });
    }

    for (const order of orders) {
      if (seenOrderIds.has(order.id) && !order.is_prn) continue;
      drafts.push({
        key: `order:${order.id}`,
        selected: preselectOrderIds ? preselectOrderIds.has(order.id) : false,
        orderId: order.id,
        scheduleId: null,
        medicationName: order.medication_name,
        specialInstructions: order.special_instructions,
        scheduledTime: null,
        status: "administered",
        actualDose: order.prescribed_dose ? String(order.prescribed_dose) : "1",
        doseUnit: order.dose_unit,
        reason: "",
      });
    }

    return drafts;
  };

  const openBatchDialog = (options?: {
    slotTime?: string;
    scheduleIds?: string[];
  }) => {
    const nowInput = toLocalDateTimeInput(new Date());
    setBatchScheduledFor(
      options?.slotTime
        ? setTimeOnLocalInput(nowInput, options.slotTime)
        : nowInput,
    );
    setBatchDefaultStatus("administered");
    setBatchNotes("");
    setPickerValue("");

    if (options?.scheduleIds && options.scheduleIds.length > 0) {
      setBatchItems(buildInitialBatchItems(new Set(options.scheduleIds)));
    } else {
      setBatchItems(buildInitialBatchItems());
    }

    setBatchOpen(true);
  };

  const handleAddFromDropdown = (key: string) => {
    setBatchItems((prev) =>
      prev.map((item) =>
        item.key === key
          ? { ...item, selected: true, status: batchDefaultStatus }
          : item,
      ),
    );
    setPickerValue("");
  };

  const handleSelectSlotInModal = (slotTime: string) => {
    const slot = scheduleSlots.find((s) => s.time === slotTime);
    if (!slot) return;
    const slotIds = new Set(slot.items.map((s) => s.id));
    setBatchScheduledFor((prev) => setTimeOnLocalInput(prev, slotTime));
    setBatchItems((prev) =>
      prev.map((item) =>
        item.scheduleId && slotIds.has(item.scheduleId)
          ? { ...item, selected: true, status: batchDefaultStatus }
          : item,
      ),
    );
  };

  const handleSelectAllBatch = (checked: boolean) => {
    setBatchItems((prev) =>
      prev.map((item) => ({ ...item, selected: checked })),
    );
  };

  const handleApplyDefaultStatus = (next: AdministrationStatus) => {
    setBatchDefaultStatus(next);
    setBatchItems((prev) =>
      prev.map((item) => (item.selected ? { ...item, status: next } : item)),
    );
  };

  const updateBatchItem = (key: string, patch: Partial<BatchItemDraft>) => {
    setBatchItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  };

  const selectedBatchItems = batchItems.filter((item) => item.selected);
  const availableBatchItems = batchItems.filter((item) => !item.selected);

  const handleBatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedBatchItems.length === 0) {
      toast.error("Select at least one medication to log");
      return;
    }

    setIsBatchLoading(true);
    const supabase = createClient();
    try {
      const scheduledIso = new Date(batchScheduledFor).toISOString();
      const nowIso = new Date().toISOString();
      const sharedNotes = batchNotes.trim() || null;

      const rows: Database["public"]["Tables"]["medication_administrations"]["Insert"][] =
        selectedBatchItems.map((item) => ({
          patient_id: patientId,
          medication_order_id: item.orderId,
          schedule_id: item.scheduleId,
          scheduled_for: scheduledIso,
          status: item.status,
          actual_dose:
            item.status === "administered" && item.actualDose
              ? Number(item.actualDose)
              : null,
          dose_unit: item.doseUnit.trim() || null,
          administered_at: item.status === "administered" ? nowIso : null,
          administered_by: item.status === "administered" ? userId : null,
          reason:
            item.status !== "administered" ? item.reason.trim() || null : null,
          notes: sharedNotes,
          recorded_by: userId,
        }));

      const { error } = await supabase
        .from("medication_administrations")
        .insert(rows);

      if (error) {
        if (error.code === "23505") {
          throw new Error(
            "One or more selected medications are already logged for this exact date & time. Uncheck already-logged entries or adjust the time.",
          );
        }
        throw error;
      }

      toast.success(
        `Logged ${rows.length} ${rows.length === 1 ? "medication" : "medications"}`,
      );
      setBatchOpen(false);
      router.refresh();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to log medications",
      );
    } finally {
      setIsBatchLoading(false);
    }
  };

  const handleGiveAllInSlot = async (
    slotTime: string,
    pendingScheds: ScheduleRow[],
  ) => {
    if (pendingScheds.length === 0) return;
    setSlotLoadingTime(slotTime);
    const supabase = createClient();
    try {
      const scheduledIso = buildScheduledIsoForToday(slotTime);
      const nowIso = new Date().toISOString();

      const rows: Database["public"]["Tables"]["medication_administrations"]["Insert"][] =
        pendingScheds.map((sched) => ({
          patient_id: patientId,
          medication_order_id: sched.medication_order_id,
          schedule_id: sched.id,
          scheduled_for: scheduledIso,
          status: "administered",
          actual_dose: sched.dose_amount,
          dose_unit: sched.dose_unit,
          administered_at: nowIso,
          administered_by: userId,
          recorded_by: userId,
        }));

      const { error } = await supabase
        .from("medication_administrations")
        .insert(rows);

      if (error) {
        if (error.code === "23505") {
          throw new Error(
            "Some doses in this time slot were already logged today",
          );
        }
        throw error;
      }

      toast.success(
        `Marked ${rows.length} ${rows.length === 1 ? "dose" : "doses"} at ${formatTime(slotTime)} as administered`,
      );
      setConfirmSlotTarget(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to log scheduled doses",
      );
    } finally {
      setSlotLoadingTime(null);
    }
  };

  const handleQuickLog = async (
    sched: ScheduleRow,
    quickStatus: AdministrationStatus,
  ) => {
    const key = `${sched.id}:${quickStatus}`;
    setQuickLoadingKey(key);
    const supabase = createClient();
    try {
      const scheduledIso = buildScheduledIsoForToday(sched.scheduled_time);
      const { error } = await supabase
        .from("medication_administrations")
        .insert({
          patient_id: patientId,
          medication_order_id: sched.medication_order_id,
          schedule_id: sched.id,
          scheduled_for: scheduledIso,
          status: quickStatus,
          actual_dose:
            quickStatus === "administered" ? sched.dose_amount : null,
          dose_unit: sched.dose_unit,
          administered_at:
            quickStatus === "administered" ? new Date().toISOString() : null,
          administered_by: quickStatus === "administered" ? userId : null,
          recorded_by: userId,
        });

      if (error) {
        toast.error(
          error.code === "23505"
            ? "This scheduled dose has already been logged for today"
            : error.message,
        );
        return;
      }

      toast.success(`Logged as ${ADMINISTRATION_STATUS_LABELS[quickStatus]}`);
      setConfirmQuickTarget(null);
      router.refresh();
    } finally {
      setQuickLoadingKey(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from("medication_administrations")
        .delete()
        .eq("id", deleteTarget.id);
      if (error) throw error;
      toast.success("MAR entry deleted");
      setDeleteTarget(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete MAR entry",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const isAnySlotBusy = slotLoadingTime !== null || quickLoadingKey !== null;

  return (
    <div className="space-y-6">
      {canEdit && scheduleSlots.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-semibold">
                Today&apos;s Scheduled Doses
              </h3>
              <p className="text-xs text-muted-foreground">
                Grouped by time slot — log an entire round in one click or
                customize per medication.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {scheduleSlots.map((slot) => {
              const pendingItems = slot.items.filter(
                (s) => !todaysLoggedBySchedule.has(s.id),
              );
              const allDone = pendingItems.length === 0;
              const isThisSlotLoading = slotLoadingTime === slot.time;

              return (
                <Card key={slot.time}>
                  <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2.5">
                      <Badge
                        variant={allDone ? "secondary" : "default"}
                        className="gap-1 font-mono text-xs"
                      >
                        <Clock className="h-3 w-3" />
                        {formatTime(slot.time)}
                      </Badge>
                      <span className="text-sm font-medium">
                        {slot.items.length}{" "}
                        {slot.items.length === 1 ? "medication" : "medications"}
                      </span>
                      {allDone ? (
                        <Badge
                          variant="outline"
                          className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        >
                          All Logged
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {pendingItems.length} pending
                        </span>
                      )}
                    </div>

                    {!allDone && (
                      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isAnySlotBusy}
                          onClick={() =>
                            openBatchDialog({
                              slotTime: slot.time,
                              scheduleIds: pendingItems.map((s) => s.id),
                            })
                          }
                        >
                          Review &amp; Log ({pendingItems.length})
                        </Button>
                        <Button
                          size="sm"
                          disabled={isAnySlotBusy}
                          onClick={() =>
                            setConfirmSlotTarget({
                              slotTime: slot.time,
                              pendingItems,
                            })
                          }
                        >
                          {isThisSlotLoading ? (
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCheck className="mr-1.5 h-3.5 w-3.5" />
                          )}
                          {isThisSlotLoading
                            ? "Logging..."
                            : `Give All (${pendingItems.length})`}
                        </Button>
                      </div>
                    )}
                  </CardHeader>

                  <CardContent className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {slot.items.map((sched) => {
                      const order = orderMap.get(sched.medication_order_id);
                      const loggedEntry = todaysLoggedBySchedule.get(sched.id);

                      return (
                        <div
                          key={sched.id}
                          className={`flex flex-col justify-between gap-2.5 rounded-lg border p-3 ${
                            loggedEntry
                              ? "bg-muted/30 opacity-80"
                              : "bg-background"
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-sm font-medium leading-tight">
                                {order?.medication_name ?? "Medication"}
                              </span>
                              {loggedEntry && (
                                <Badge
                                  variant="outline"
                                  className={`shrink-0 text-[10px] ${getAdministrationStatusBadgeClass(
                                    loggedEntry.status,
                                  )}`}
                                >
                                  {
                                    ADMINISTRATION_STATUS_LABELS[
                                      loggedEntry.status
                                    ]
                                  }
                                </Badge>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {formatNumber(sched.dose_amount)}{" "}
                              {sched.dose_unit}
                              {sched.instructions
                                ? ` • ${sched.instructions}`
                                : ""}
                            </p>
                            {order?.special_instructions && (
                              <div className="mt-2 flex items-start gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-900 dark:text-amber-300">
                                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                                <span>{order.special_instructions}</span>
                              </div>
                            )}
                          </div>

                          {!loggedEntry && (
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                className="h-8 flex-1 text-xs"
                                disabled={isAnySlotBusy}
                                onClick={() =>
                                  setConfirmQuickTarget({
                                    sched,
                                    status: "administered",
                                  })
                                }
                              >
                                {quickLoadingKey ===
                                `${sched.id}:administered` ? (
                                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                )}
                                {quickLoadingKey === `${sched.id}:administered`
                                  ? "Logging..."
                                  : "Give"}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs"
                                disabled={isAnySlotBusy}
                                onClick={() =>
                                  setConfirmQuickTarget({
                                    sched,
                                    status: "skipped",
                                  })
                                }
                              >
                                {quickLoadingKey === `${sched.id}:skipped` && (
                                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                                )}
                                Skip
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {(
            [
              "all",
              "administered",
              "missed",
              "skipped",
              "refused",
              "held",
            ] as const
          ).map((st) => (
            <Button
              key={st}
              size="sm"
              variant={statusFilter === st ? "default" : "outline"}
              className="shrink-0"
              onClick={() => setStatusFilter(st)}
            >
              {st === "all" ? "All" : ADMINISTRATION_STATUS_LABELS[st]}
            </Button>
          ))}
        </div>

        {canEdit && orders.length > 0 && (
          <Button size="sm" className="w-full sm:w-auto" onClick={() => openBatchDialog()}>
            <Plus className="mr-1.5 h-4 w-4" />
            Log Medications
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {filteredAdmins.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ClipboardList className="h-8 w-8 text-muted-foreground/60" />
              <p className="mt-3 text-sm font-medium">No MAR entries yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Logged administrations will appear here in chronological order.
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y md:hidden">
                {filteredAdmins.map((entry) => {
                  const order = orderMap.get(entry.medication_order_id);
                  const actorId = entry.administered_by ?? entry.recorded_by;
                  const extraNotes = [entry.reason, entry.notes]
                    .filter(Boolean)
                    .join(" — ");
                  return (
                    <div key={entry.id} className="space-y-1.5 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {order?.medication_name ?? "Medication"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime(entry.scheduled_for)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Badge
                            variant="outline"
                            className={getAdministrationStatusBadgeClass(entry.status)}
                          >
                            {ADMINISTRATION_STATUS_LABELS[entry.status]}
                          </Badge>
                          {isAdmin && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              onClick={() => setDeleteTarget(entry)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {entry.actual_dose && (
                          <span>
                            Dose: {formatNumber(entry.actual_dose)} {entry.dose_unit ?? ""}
                          </span>
                        )}
                        {actorId && (
                          <span>By {profileMap[actorId] ?? "Caregiver"}</span>
                        )}
                      </div>
                      {extraNotes && (
                        <p className="text-xs text-muted-foreground">{extraNotes}</p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Medication</TableHead>
                      <TableHead>Scheduled For</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Dose</TableHead>
                      <TableHead className="hidden md:table-cell">
                        Recorded By
                      </TableHead>
                      <TableHead className="hidden lg:table-cell">
                        Notes / Reason
                      </TableHead>
                      {isAdmin && <TableHead className="w-10" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAdmins.map((entry) => {
                      const order = orderMap.get(entry.medication_order_id);
                      const actorId = entry.administered_by ?? entry.recorded_by;
                      return (
                        <TableRow key={entry.id}>
                          <TableCell className="font-medium">
                            {order?.medication_name ?? "Medication"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {formatDateTime(entry.scheduled_for)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={getAdministrationStatusBadgeClass(
                                entry.status,
                              )}
                            >
                              {ADMINISTRATION_STATUS_LABELS[entry.status]}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {entry.actual_dose
                              ? `${formatNumber(entry.actual_dose)} ${entry.dose_unit ?? ""}`
                              : "—"}
                          </TableCell>
                          <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                            {actorId ? (profileMap[actorId] ?? "Caregiver") : "—"}
                          </TableCell>
                          <TableCell className="hidden max-w-xs truncate text-xs text-muted-foreground lg:table-cell">
                            {[entry.reason, entry.notes]
                              .filter(Boolean)
                              .join(" — ") || "—"}
                          </TableCell>
                          {isAdmin && (
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                onClick={() => setDeleteTarget(entry)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={batchOpen}
        onOpenChange={(next) => !isBatchLoading && setBatchOpen(next)}
      >
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Log Multiple Medications</DialogTitle>
            <DialogDescription>
              Select one or more medications to record together for the same
              date and time. You can still set a different status (e.g., Held)
              per medication.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleBatchSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="batch-time">Date &amp; Time *</Label>
                <Input
                  id="batch-time"
                  type="datetime-local"
                  required
                  value={batchScheduledFor}
                  onChange={(e) => setBatchScheduledFor(e.target.value)}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Set Status for Selected</Label>
                <Select
                  value={batchDefaultStatus}
                  onValueChange={(v) =>
                    handleApplyDefaultStatus(v as AdministrationStatus)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="administered">Administered</SelectItem>
                    <SelectItem value="missed">Missed</SelectItem>
                    <SelectItem value="skipped">Skipped</SelectItem>
                    <SelectItem value="refused">Refused</SelectItem>
                    <SelectItem value="held">Held</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="grid gap-1.5">
                <Label>Add Medication</Label>
                <Select
                  value={pickerValue}
                  onValueChange={handleAddFromDropdown}
                  disabled={availableBatchItems.length === 0}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={
                        availableBatchItems.length === 0
                          ? "All medications already added"
                          : "Select a medication to add..."
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {availableBatchItems.map((item) => (
                      <SelectItem key={item.key} value={item.key}>
                        {item.medicationName}
                        {item.scheduledTime
                          ? ` — ${formatTime(item.scheduledTime)}`
                          : " — Unscheduled / PRN"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {scheduleSlots.map((slot) => (
                  <Button
                    key={slot.time}
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="h-7 px-2 font-mono text-xs"
                    onClick={() => handleSelectSlotInModal(slot.time)}
                  >
                    + {formatTime(slot.time)} ({slot.items.length})
                  </Button>
                ))}
                {availableBatchItems.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    onClick={() => handleSelectAllBatch(true)}
                  >
                    Add All
                  </Button>
                )}
                {selectedBatchItems.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs text-muted-foreground"
                    onClick={() => handleSelectAllBatch(false)}
                  >
                    Clear ({selectedBatchItems.length})
                  </Button>
                )}
              </div>
            </div>

            {selectedBatchItems.length > 0 && (
              <div className="max-h-[40vh] space-y-2 overflow-y-auto rounded-lg border p-2.5">
                {selectedBatchItems.map((item) => {
                  const alreadyLoggedToday =
                    item.scheduleId !== null &&
                    todaysLoggedBySchedule.has(item.scheduleId);

                  return (
                    <div
                      key={item.key}
                      className="rounded-md border border-primary/30 bg-primary/5 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-medium leading-tight">
                            {item.medicationName}
                          </span>
                          {item.scheduledTime ? (
                            <Badge
                              variant="secondary"
                              className="font-mono text-[10px]"
                            >
                              {formatTime(item.scheduledTime)}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px]">
                              Unscheduled / PRN
                            </Badge>
                          )}
                          {alreadyLoggedToday && (
                            <Badge
                              variant="outline"
                              className="border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-400"
                            >
                              Logged today
                            </Badge>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
                          onClick={() =>
                            updateBatchItem(item.key, { selected: false })
                          }
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>

                      {item.specialInstructions && (
                        <div className="mt-1.5 flex items-start gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-900 dark:text-amber-300">
                          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                          <span>{item.specialInstructions}</span>
                        </div>
                      )}

                      <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                        <Select
                          value={item.status}
                          onValueChange={(v) =>
                            updateBatchItem(item.key, {
                              status: v as AdministrationStatus,
                            })
                          }
                        >
                          <SelectTrigger className="h-8 bg-background text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="administered">
                              Administered
                            </SelectItem>
                            <SelectItem value="held">Held</SelectItem>
                            <SelectItem value="skipped">Skipped</SelectItem>
                            <SelectItem value="refused">Refused</SelectItem>
                            <SelectItem value="missed">Missed</SelectItem>
                          </SelectContent>
                        </Select>

                        <div className="flex gap-1.5">
                          <Input
                            type="number"
                            step="any"
                            min="0.001"
                            value={item.actualDose}
                            onChange={(e) =>
                              updateBatchItem(item.key, {
                                actualDose: e.target.value,
                              })
                            }
                            placeholder="Dose"
                            className="h-8 bg-background text-xs"
                          />
                          <Input
                            value={item.doseUnit}
                            onChange={(e) =>
                              updateBatchItem(item.key, {
                                doseUnit: e.target.value,
                              })
                            }
                            placeholder="Unit"
                            className="h-8 w-24 bg-background text-xs"
                          />
                        </div>

                        {item.status !== "administered" && (
                          <Input
                            value={item.reason}
                            onChange={(e) =>
                              updateBatchItem(item.key, {
                                reason: e.target.value,
                              })
                            }
                            placeholder="Reason (e.g., BP 95/60)"
                            className="h-8 bg-background text-xs"
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid gap-1.5">
              <Label htmlFor="batch-notes">Shared Notes (optional)</Label>
              <Textarea
                id="batch-notes"
                rows={2}
                value={batchNotes}
                onChange={(e) => setBatchNotes(e.target.value)}
                placeholder="Applies to all selected medications in this round..."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isBatchLoading}
                onClick={() => setBatchOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isBatchLoading || selectedBatchItems.length === 0}
              >
                {isBatchLoading && (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                )}
                {isBatchLoading
                  ? "Logging..."
                  : `Log ${selectedBatchItems.length} ${selectedBatchItems.length === 1 ? "Medication" : "Medications"}`}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmQuickTarget)}
        onOpenChange={(next) => !next && setConfirmQuickTarget(null)}
        variant="default"
        title={
          confirmQuickTarget?.status === "administered"
            ? "Confirm Medication Administration"
            : "Confirm Skip Dose"
        }
        description={(() => {
          if (!confirmQuickTarget) return "";
          const ord = orderMap.get(
            confirmQuickTarget.sched.medication_order_id,
          );
          const med = ord?.medication_name ?? "this medication";
          const dose = `${formatNumber(confirmQuickTarget.sched.dose_amount)} ${confirmQuickTarget.sched.dose_unit}`;
          const time = formatTime(confirmQuickTarget.sched.scheduled_time);
          const precaution = ord?.special_instructions
            ? ` Precaution: ${ord.special_instructions}.`
            : "";
          return confirmQuickTarget.status === "administered"
            ? `Mark ${med} (${dose}) scheduled for ${time} as Administered?${precaution}`
            : `Mark ${med} (${dose}) scheduled for ${time} as Skipped?`;
        })()}
        confirmLabel={
          confirmQuickTarget?.status === "administered"
            ? "Confirm Give Dose"
            : "Confirm Skip"
        }
        loadingLabel="Logging..."
        isLoading={quickLoadingKey !== null}
        onConfirm={() => {
          if (!confirmQuickTarget) return;
          return handleQuickLog(
            confirmQuickTarget.sched,
            confirmQuickTarget.status,
          );
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmSlotTarget)}
        onOpenChange={(next) => !next && setConfirmSlotTarget(null)}
        variant="default"
        title={`Confirm Give All (${confirmSlotTarget ? formatTime(confirmSlotTarget.slotTime) : ""})`}
        description={(() => {
          if (!confirmSlotTarget) return "";
          const names = confirmSlotTarget.pendingItems
            .map(
              (s) =>
                orderMap.get(s.medication_order_id)?.medication_name ??
                "Medication",
            )
            .join(", ");
          const withPrecautions = confirmSlotTarget.pendingItems
            .map((s) => orderMap.get(s.medication_order_id))
            .filter((o) => Boolean(o?.special_instructions))
            .map((o) => `${o!.medication_name}: ${o!.special_instructions}`);
          const precautionText =
            withPrecautions.length > 0
              ? ` Check precautions first — ${withPrecautions.join(" | ")}.`
              : "";
          return `Mark ${confirmSlotTarget.pendingItems.length} pending medications (${names}) as Administered?${precautionText}`;
        })()}
        confirmLabel={`Give All (${confirmSlotTarget?.pendingItems.length ?? 0})`}
        loadingLabel="Logging..."
        isLoading={slotLoadingTime !== null}
        onConfirm={() => {
          if (!confirmSlotTarget) return;
          return handleGiveAllInSlot(
            confirmSlotTarget.slotTime,
            confirmSlotTarget.pendingItems,
          );
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => !next && setDeleteTarget(null)}
        title="Delete MAR Entry"
        description="Are you sure you want to delete this medication administration record? This action cannot be undone."
        confirmLabel="Delete Record"
        loadingLabel="Deleting..."
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
