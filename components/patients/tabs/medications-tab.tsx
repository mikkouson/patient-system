"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Clock,
  History,
  LayoutGrid,
  Loader2,
  PauseCircle,
  Pencil,
  Pill,
  Plus,
  Printer,
  TableProperties,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import {
  canEditClinical,
  canManageAdmin,
  formatDate,
  formatDateTime,
  formatDaysOfWeek,
  formatNumber,
  formatTime,
  getMedicationStatusBadgeClass,
  getTimePeriod,
  MEDICATION_ROUTES,
  MEDICATION_STATUS_LABELS,
  parseStrength,
  STRENGTH_UNITS,
  WEEKDAYS,
  type MedicationStatus,
  type MembershipRole,
} from "@/lib/clinical";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
type StatusHistoryRow = Database["public"]["Tables"]["medication_status_history"]["Row"];
type CatalogRow = Database["public"]["Tables"]["medication_catalog"]["Row"];

type MedicationsTabProps = {
  patientId: string;
  userId: string;
  role: MembershipRole | null;
  orders: OrderRow[];
  schedules: ScheduleRow[];
  statusHistory: StatusHistoryRow[];
  catalog: CatalogRow[];
};

const FREQUENCY_PRESETS = [
  { label: "Once (8AM)", times: ["08:00"], method: "Take once a day, orally" },
  { label: "Once (12NN)", times: ["12:00"], method: "Take once a day at noon, orally" },
  { label: "Once (Night 9PM)", times: ["21:00"], method: "Take once a day at night, orally" },
  { label: "2× Daily (8AM, 6PM)", times: ["08:00", "18:00"], method: "Take two times a day, orally" },
  { label: "3× Daily (8AM, 1PM, 6PM)", times: ["08:00", "13:00", "18:00"], method: "Take three times a day, orally" },
  { label: "Every 8h (6AM, 2PM, 10PM)", times: ["06:00", "14:00", "22:00"], method: "Take every 8 hours" },
] as const;

export function MedicationsTab({
  patientId,
  userId,
  role,
  orders,
  schedules,
  statusHistory,
  catalog,
}: MedicationsTabProps) {
  const router = useRouter();
  const canEdit = canEditClinical(role);
  const isAdmin = canManageAdmin(role);

  const [viewMode, setViewMode] = useState<"sheet" | "cards">("sheet");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [orderOpen, setOrderOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<OrderRow | null>(null);
  const [isOrderLoading, setIsOrderLoading] = useState(false);

  const [selectedCatalogId, setSelectedCatalogId] = useState<string>("custom");
  const [medName, setMedName] = useState("");
  const [prescribedDose, setPrescribedDose] = useState("");
  const [doseUnit, setDoseUnit] = useState("mg");
  const [customDoseUnit, setCustomDoseUnit] = useState("");
  const [dosePerIntake, setDosePerIntake] = useState("1");
  const [intakeUnit, setIntakeUnit] = useState("tablet");
  const [customIntakeUnit, setCustomIntakeUnit] = useState("");
  const [dailyQty, setDailyQty] = useState("1");
  const [route, setRoute] = useState("Oral");
  const [customRoute, setCustomRoute] = useState("");
  const [isPrn, setIsPrn] = useState(false);
  const [orderTimes, setOrderTimes] = useState<string[]>(["08:00"]);
  const [newTimeInput, setNewTimeInput] = useState("13:00");
  const [orderDays, setOrderDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]);
  const [prescribedBy, setPrescribedBy] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState("");
  const [instructions, setInstructions] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");

  const [scheduleOrder, setScheduleOrder] = useState<OrderRow | null>(null);
  const [schedTime, setSchedTime] = useState("08:00");
  const [schedDose, setSchedDose] = useState("");
  const [schedUnit, setSchedUnit] = useState("tablet");
  const [customSchedUnit, setCustomSchedUnit] = useState("");
  const [schedDays, setSchedDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]);
  const [schedStart, setSchedStart] = useState(new Date().toISOString().slice(0, 10));
  const [schedEnd, setSchedEnd] = useState("");
  const [schedNotes, setSchedNotes] = useState("");
  const [isScheduleLoading, setIsScheduleLoading] = useState(false);

  const [togglingScheduleId, setTogglingScheduleId] = useState<string | null>(null);

  const [statusOrder, setStatusOrder] = useState<OrderRow | null>(null);
  const [nextStatus, setNextStatus] = useState<MedicationStatus>("on_hold");
  const [statusReason, setStatusReason] = useState("");
  const [authorizedByName, setAuthorizedByName] = useState("");
  const [expectedResumeAt, setExpectedResumeAt] = useState("");
  const [isStatusLoading, setIsStatusLoading] = useState(false);

  const [historyOrder, setHistoryOrder] = useState<OrderRow | null>(null);

  const [deleteOrderTarget, setDeleteOrderTarget] = useState<OrderRow | null>(null);
  const [isDeletingOrder, setIsDeletingOrder] = useState(false);

  const [deleteScheduleTarget, setDeleteScheduleTarget] = useState<ScheduleRow | null>(null);
  const [isDeletingSchedule, setIsDeletingSchedule] = useState(false);

  const filteredOrders =
    statusFilter === "all" ? orders : orders.filter((o) => o.status === statusFilter);

  const syncDailyQty = (perDose: string, timesCount: number) => {
    const doseNum = Number(perDose);
    if (!Number.isNaN(doseNum) && doseNum > 0 && timesCount > 0) {
      setDailyQty(String(doseNum * timesCount));
    }
  };

  const applyFrequencyPreset = (preset: (typeof FREQUENCY_PRESETS)[number]) => {
    setIsPrn(false);
    setOrderTimes([...preset.times]);
    syncDailyQty(dosePerIntake, preset.times.length);
    if (!instructions.trim()) {
      setInstructions(preset.method);
    }
  };

  const handleAddOrderTime = () => {
    if (!newTimeInput) return;
    if (orderTimes.includes(newTimeInput)) {
      toast.error("That time is already in the schedule");
      return;
    }
    const updated = [...orderTimes, newTimeInput].sort();
    setOrderTimes(updated);
    setIsPrn(false);
    syncDailyQty(dosePerIntake, updated.length);
  };

  const handleRemoveOrderTime = (timeToRemove: string) => {
    const updated = orderTimes.filter((t) => t !== timeToRemove);
    setOrderTimes(updated);
    if (updated.length > 0) {
      syncDailyQty(dosePerIntake, updated.length);
    }
  };

  const toggleOrderDay = (day: number) => {
    setOrderDays((prev) =>
      prev.includes(day)
        ? prev.length > 1
          ? prev.filter((d) => d !== day)
          : prev
        : [...prev, day].sort((a, b) => a - b)
    );
  };

  const handleCatalogPick = (val: string) => {
    setSelectedCatalogId(val);
    if (val === "custom") return;
    const item = catalog.find((c) => c.id === val);
    if (!item) return;
    const label = [
      item.generic_name,
      item.brand_name ? `(${item.brand_name})` : null,
      item.strength,
      item.dosage_form,
    ]
      .filter(Boolean)
      .join(" ");
    setMedName(label);
    if (item.strength) {
      const parsed = parseStrength(item.strength);
      if (parsed.value) setPrescribedDose(parsed.value);
      setDoseUnit(parsed.unit);
      setCustomDoseUnit(parsed.customUnit);
    }
    if (item.dosage_form) {
      const formUnit = STRENGTH_UNITS.find(
        (u) => u !== "Other" && u.toLowerCase() === item.dosage_form?.toLowerCase()
      );
      if (formUnit) {
        setIntakeUnit(formUnit);
        setCustomIntakeUnit("");
      }
    }
    if (item.route) {
      const knownRoute = MEDICATION_ROUTES.find(
        (r) => r !== "Other" && r.toLowerCase() === item.route?.toLowerCase()
      );
      if (knownRoute) {
        setRoute(knownRoute);
        setCustomRoute("");
      } else {
        setRoute("Other");
        setCustomRoute(item.route);
      }
    }
  };

  const openCreateOrderModal = () => {
    setEditingOrder(null);
    setSelectedCatalogId("custom");
    setMedName("");
    setPrescribedDose("");
    setDoseUnit("mg");
    setCustomDoseUnit("");
    setDosePerIntake("1");
    setIntakeUnit("tablet");
    setCustomIntakeUnit("");
    setDailyQty("1");
    setRoute("Oral");
    setCustomRoute("");
    setIsPrn(false);
    setOrderTimes(["08:00"]);
    setOrderDays([1, 2, 3, 4, 5, 6, 7]);
    setPrescribedBy("");
    setStartDate(new Date().toISOString().slice(0, 10));
    setEndDate("");
    setInstructions("");
    setSpecialInstructions("");
    setOrderOpen(true);
  };

  const openEditOrderModal = (order: OrderRow) => {
    setEditingOrder(order);
    setSelectedCatalogId(order.medication_id ?? "custom");
    setMedName(order.medication_name);
    setPrescribedDose(order.prescribed_dose ? String(order.prescribed_dose) : "");

    const knownUnit = STRENGTH_UNITS.find(
      (u) => u !== "Other" && u.toLowerCase() === order.dose_unit.toLowerCase()
    );
    if (knownUnit) {
      setDoseUnit(knownUnit);
      setCustomDoseUnit("");
    } else {
      setDoseUnit("Other");
      setCustomDoseUnit(order.dose_unit);
    }

    setDailyQty(order.daily_quantity ? String(order.daily_quantity) : "");

    if (!order.route) {
      setRoute("none");
      setCustomRoute("");
    } else {
      const knownRoute = MEDICATION_ROUTES.find(
        (r) => r !== "Other" && r.toLowerCase() === order.route?.toLowerCase()
      );
      if (knownRoute) {
        setRoute(knownRoute);
        setCustomRoute("");
      } else {
        setRoute("Other");
        setCustomRoute(order.route);
      }
    }

    setIsPrn(order.is_prn);
    setPrescribedBy(order.prescribed_by ?? "");
    setStartDate(order.start_date);
    setEndDate(order.end_date ?? "");
    setInstructions(order.instructions ?? "");
    setSpecialInstructions(order.special_instructions ?? "");
    setOrderOpen(true);
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedUnit = doseUnit === "Other" ? customDoseUnit.trim() : doseUnit;
    const resolvedIntakeUnit =
      intakeUnit === "Other" ? customIntakeUnit.trim() : intakeUnit;
    const resolvedRoute =
      route === "none"
        ? null
        : route === "Other"
          ? customRoute.trim() || null
          : route;
    if (!medName.trim() || !resolvedUnit) {
      toast.error("Medication name and unit are required");
      return;
    }

    setIsOrderLoading(true);
    const supabase = createClient();
    try {
      if (editingOrder) {
        const { error } = await supabase
          .from("medication_orders")
          .update({
            medication_id: selectedCatalogId === "custom" ? null : selectedCatalogId,
            medication_name: medName.trim(),
            prescribed_dose: prescribedDose ? Number(prescribedDose) : null,
            dose_unit: resolvedUnit,
            daily_quantity: dailyQty ? Number(dailyQty) : null,
            route: resolvedRoute,
            is_prn: isPrn,
            prescribed_by: prescribedBy.trim() || null,
            start_date: startDate,
            end_date: endDate || null,
            instructions: instructions.trim() || null,
            special_instructions: specialInstructions.trim() || null,
          })
          .eq("id", editingOrder.id);

        if (error) throw error;
        toast.success("Medication updated");
      } else {
        const { data: createdOrder, error: orderError } = await supabase
          .from("medication_orders")
          .insert({
            patient_id: patientId,
            medication_id: selectedCatalogId === "custom" ? null : selectedCatalogId,
            medication_name: medName.trim(),
            prescribed_dose: prescribedDose ? Number(prescribedDose) : null,
            dose_unit: resolvedUnit,
            daily_quantity: dailyQty ? Number(dailyQty) : null,
            route: resolvedRoute,
            is_prn: isPrn,
            prescribed_by: prescribedBy.trim() || null,
            start_date: startDate,
            end_date: endDate || null,
            instructions: instructions.trim() || null,
            special_instructions: specialInstructions.trim() || null,
            created_by: userId,
          })
          .select()
          .single();

        if (orderError) throw orderError;

        if (!isPrn && orderTimes.length > 0 && createdOrder) {
          const perDoseAmount = Number(dosePerIntake) > 0 ? Number(dosePerIntake) : 1;
          const scheduleRows = orderTimes.map((time) => ({
            patient_id: patientId,
            medication_order_id: createdOrder.id,
            scheduled_time: time,
            days_of_week: orderDays,
            dose_amount: perDoseAmount,
            dose_unit: resolvedIntakeUnit || resolvedUnit,
            start_date: startDate,
            end_date: endDate || null,
            instructions: instructions.trim() || null,
          }));

          const { error: schedError } = await supabase
            .from("medication_schedules")
            .insert(scheduleRows);

          if (schedError) throw schedError;
        }

        toast.success(
          !isPrn && orderTimes.length > 0
            ? `Medication added with ${orderTimes.length} scheduled ${orderTimes.length === 1 ? "time" : "times"}`
            : "Medication order added"
        );
      }

      setOrderOpen(false);
      setEditingOrder(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save medication");
    } finally {
      setIsOrderLoading(false);
    }
  };

  const handleConfirmDeleteOrder = async () => {
    if (!deleteOrderTarget) return;
    setIsDeletingOrder(true);
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from("medication_orders")
        .delete()
        .eq("id", deleteOrderTarget.id);

      if (error) {
        if (error.code === "23503") {
          throw new Error(
            "This medication has MAR or status history and cannot be hard-deleted. Mark it Discontinued instead."
          );
        }
        throw error;
      }

      toast.success("Medication deleted");
      setDeleteOrderTarget(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to delete medication");
    } finally {
      setIsDeletingOrder(false);
    }
  };

  const openScheduleModal = (order: OrderRow, defaultTime = "08:00") => {
    setScheduleOrder(order);
    setSchedTime(defaultTime);
    setSchedDose("1");
    const knownUnit = STRENGTH_UNITS.find(
      (u) => u !== "Other" && u.toLowerCase() === order.dose_unit.toLowerCase()
    );
    if (knownUnit) {
      setSchedUnit(knownUnit);
      setCustomSchedUnit("");
    } else {
      setSchedUnit("tablet");
      setCustomSchedUnit("");
    }
    setSchedDays([1, 2, 3, 4, 5, 6, 7]);
    setSchedStart(order.start_date);
    setSchedEnd(order.end_date ?? "");
    setSchedNotes(order.instructions ?? "");
  };

  const toggleDay = (day: number) => {
    setSchedDays((prev) =>
      prev.includes(day)
        ? prev.length > 1
          ? prev.filter((d) => d !== day)
          : prev
        : [...prev, day].sort((a, b) => a - b)
    );
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleOrder) return;
    const resolvedUnit = schedUnit === "Other" ? customSchedUnit.trim() : schedUnit;
    if (!schedDose || Number(schedDose) <= 0 || !resolvedUnit) {
      toast.error("Enter a valid dose amount and unit");
      return;
    }

    setIsScheduleLoading(true);
    const supabase = createClient();
    try {
      const { error } = await supabase.from("medication_schedules").insert({
        patient_id: patientId,
        medication_order_id: scheduleOrder.id,
        scheduled_time: schedTime,
        days_of_week: schedDays,
        dose_amount: Number(schedDose),
        dose_unit: resolvedUnit,
        start_date: schedStart,
        end_date: schedEnd || null,
        instructions: schedNotes.trim() || null,
      });

      if (error) throw error;
      toast.success("Schedule added");
      setScheduleOrder(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to add schedule");
    } finally {
      setIsScheduleLoading(false);
    }
  };

  const handleToggleScheduleActive = async (sched: ScheduleRow) => {
    setTogglingScheduleId(sched.id);
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from("medication_schedules")
        .update({ is_active: !sched.is_active })
        .eq("id", sched.id);
      if (error) throw error;
      toast.success(sched.is_active ? "Schedule paused" : "Schedule activated");
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update schedule");
    } finally {
      setTogglingScheduleId(null);
    }
  };

  const handleConfirmDeleteSchedule = async () => {
    if (!deleteScheduleTarget) return;
    setIsDeletingSchedule(true);
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from("medication_schedules")
        .delete()
        .eq("id", deleteScheduleTarget.id);
      if (error) throw error;
      toast.success("Schedule removed");
      setDeleteScheduleTarget(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to remove schedule");
    } finally {
      setIsDeletingSchedule(false);
    }
  };

  const openStatusModal = (order: OrderRow) => {
    setStatusOrder(order);
    setNextStatus(order.status === "on_hold" ? "active" : "on_hold");
    setStatusReason("");
    setAuthorizedByName("");
    setExpectedResumeAt("");
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusOrder) return;
    if (nextStatus === "on_hold" && !statusReason.trim()) {
      toast.error("Hold reason is required when placing a medication on hold");
      return;
    }

    setIsStatusLoading(true);
    const supabase = createClient();
    try {
      const updatePayload: Database["public"]["Tables"]["medication_orders"]["Update"] = {
        status: nextStatus,
        status_reason: statusReason.trim() || null,
        hold_reason: nextStatus === "on_hold" ? statusReason.trim() : null,
        held_at: nextStatus === "on_hold" ? new Date().toISOString() : null,
        held_by: nextStatus === "on_hold" ? userId : null,
        expected_resume_at:
          nextStatus === "on_hold" && expectedResumeAt
            ? new Date(expectedResumeAt).toISOString()
            : null,
      };

      const { error: orderError } = await supabase
        .from("medication_orders")
        .update(updatePayload)
        .eq("id", statusOrder.id);

      if (orderError) throw orderError;

      const { error: histError } = await supabase.from("medication_status_history").insert({
        patient_id: patientId,
        medication_order_id: statusOrder.id,
        previous_status: statusOrder.status,
        new_status: nextStatus,
        reason: statusReason.trim() || null,
        authorized_by_name: authorizedByName.trim() || null,
        changed_by: userId,
      });

      if (histError) throw histError;

      toast.success(`Medication marked ${MEDICATION_STATUS_LABELS[nextStatus]}`);
      setStatusOrder(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setIsStatusLoading(false);
    }
  };

  const renderPeriodCells = (
    order: OrderRow,
    periodSchedules: ScheduleRow[],
    defaultAddTime: string
  ) => {
    if (periodSchedules.length === 0) {
      return canEdit ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs text-muted-foreground/40 hover:text-foreground"
          onClick={() => openScheduleModal(order, defaultAddTime)}
        >
          +
        </Button>
      ) : (
        <span className="text-muted-foreground/40">—</span>
      );
    }

    return (
      <div className="flex flex-wrap items-center justify-center gap-1">
        {periodSchedules.map((sched) => (
          <Badge
            key={sched.id}
            variant={sched.is_active ? "default" : "outline"}
            className={`font-mono text-[11px] ${!sched.is_active ? "opacity-50 line-through" : ""}`}
          >
            {formatTime(sched.scheduled_time)}
          </Badge>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {(["all", "active", "on_hold", "completed", "discontinued"] as const).map((st) => (
            <Button
              key={st}
              size="sm"
              variant={statusFilter === st ? "default" : "outline"}
              className="shrink-0"
              onClick={() => setStatusFilter(st)}
            >
              {st === "all" ? "All" : MEDICATION_STATUS_LABELS[st]}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden rounded-md border bg-background p-0.5 md:inline-flex">
            <Button
              type="button"
              size="sm"
              variant={viewMode === "sheet" ? "secondary" : "ghost"}
              className="h-7 px-2.5 text-xs"
              onClick={() => setViewMode("sheet")}
            >
              <TableProperties className="mr-1.5 h-3.5 w-3.5" />
              Schedule Sheet
            </Button>
            <Button
              type="button"
              size="sm"
              variant={viewMode === "cards" ? "secondary" : "ghost"}
              className="h-7 px-2.5 text-xs"
              onClick={() => setViewMode("cards")}
            >
              <LayoutGrid className="mr-1.5 h-3.5 w-3.5" />
              Cards
            </Button>
          </div>

          {filteredOrders.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => window.print()}
            >
              <Printer className="mr-1.5 h-3.5 w-3.5" />
              Print
            </Button>
          )}

          {canEdit && (
            <Button size="sm" className="flex-1 sm:flex-initial" onClick={openCreateOrderModal}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Medication
            </Button>
          )}
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Pill className="h-8 w-8 text-muted-foreground/60" />
            <p className="mt-3 text-sm font-medium">No medication orders found</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add prescriptions and configure Morning, Afternoon, and Evening dosing times here.
            </p>
          </CardContent>
        </Card>
      ) : viewMode === "sheet" ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Home Instruction Schedule</CardTitle>
            <CardDescription>
              Daily Morning, Afternoon, and Evening medication schedule with clinical hold precautions.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y md:hidden">
              {filteredOrders.map((order) => {
                const orderSchedules = schedules.filter(
                  (s) => s.medication_order_id === order.id
                );
                const morningScheds = orderSchedules.filter(
                  (s) => getTimePeriod(s.scheduled_time) === "morning"
                );
                const afternoonScheds = orderSchedules.filter(
                  (s) => getTimePeriod(s.scheduled_time) === "afternoon"
                );
                const eveningScheds = orderSchedules.filter(
                  (s) => getTimePeriod(s.scheduled_time) === "evening"
                );
                const orderHistory = statusHistory.filter(
                  (h) => h.medication_order_id === order.id
                );
                const isHold = order.status === "on_hold";

                return (
                  <div
                    key={order.id}
                    className={`space-y-2.5 p-3.5 ${isHold ? "bg-rose-500/5" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-sm">{order.medication_name}</span>
                          {order.status !== "active" && (
                            <Badge
                              variant="outline"
                              className={getMedicationStatusBadgeClass(order.status)}
                            >
                              {MEDICATION_STATUS_LABELS[order.status]}
                            </Badge>
                          )}
                          {order.is_prn && <Badge variant="secondary">PRN</Badge>}
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {order.instructions ||
                            [
                              order.prescribed_dose
                                ? `${formatNumber(order.prescribed_dose)} ${order.dose_unit}`
                                : order.dose_unit,
                              order.route,
                            ]
                              .filter(Boolean)
                              .join(" • ")}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5 print:hidden">
                        {canEdit && (
                          <>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={() => openEditOrderModal(order)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={() => openStatusModal(order)}
                            >
                              <PauseCircle className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                        {orderHistory.length > 0 && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => setHistoryOrder(order)}
                          >
                            <History className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {isAdmin && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setDeleteOrderTarget(order)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 rounded-md border bg-muted/25 p-2 text-center">
                      <div>
                        <p className="mb-1 text-[10px] font-medium text-muted-foreground">
                          Morning
                        </p>
                        {renderPeriodCells(order, morningScheds, "08:00")}
                      </div>
                      <div>
                        <p className="mb-1 text-[10px] font-medium text-muted-foreground">
                          Afternoon
                        </p>
                        {renderPeriodCells(order, afternoonScheds, "13:00")}
                      </div>
                      <div>
                        <p className="mb-1 text-[10px] font-medium text-muted-foreground">
                          Evening
                        </p>
                        {renderPeriodCells(order, eveningScheds, "18:00")}
                      </div>
                    </div>

                    {order.special_instructions && (
                      <div className="flex items-start gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-900 dark:text-amber-300">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{order.special_instructions}</span>
                      </div>
                    )}
                    {isHold && order.hold_reason && (
                      <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-800 dark:text-rose-300">
                        <span className="font-medium">On Hold:</span> {order.hold_reason}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[200px]">Medicines</TableHead>
                    <TableHead className="min-w-[180px]">Method of Administration</TableHead>
                    <TableHead className="w-28 text-center">Morning</TableHead>
                    <TableHead className="w-28 text-center">Afternoon</TableHead>
                    <TableHead className="w-28 text-center">Evening</TableHead>
                    <TableHead className="min-w-[210px]">Other Instructions</TableHead>
                    <TableHead className="w-40 text-right print:hidden">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOrders.map((order) => {
                    const orderSchedules = schedules.filter(
                      (s) => s.medication_order_id === order.id
                    );
                    const morningScheds = orderSchedules.filter(
                      (s) => getTimePeriod(s.scheduled_time) === "morning"
                    );
                    const afternoonScheds = orderSchedules.filter(
                      (s) => getTimePeriod(s.scheduled_time) === "afternoon"
                    );
                    const eveningScheds = orderSchedules.filter(
                      (s) => getTimePeriod(s.scheduled_time) === "evening"
                    );
                    const orderHistory = statusHistory.filter(
                      (h) => h.medication_order_id === order.id
                    );
                    const isHold = order.status === "on_hold";

                    return (
                      <TableRow
                        key={order.id}
                        className={isHold ? "bg-rose-500/5 hover:bg-rose-500/10" : undefined}
                      >
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold">{order.medication_name}</span>
                            {order.status !== "active" && (
                              <Badge
                                variant="outline"
                                className={getMedicationStatusBadgeClass(order.status)}
                              >
                                {MEDICATION_STATUS_LABELS[order.status]}
                              </Badge>
                            )}
                            {order.is_prn && <Badge variant="secondary">PRN</Badge>}
                          </div>
                          {order.end_date && (
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              Until {formatDate(order.end_date)}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          <p className="text-foreground">
                            {order.instructions ||
                              [
                                order.prescribed_dose
                                  ? `${formatNumber(order.prescribed_dose)} ${order.dose_unit}`
                                  : order.dose_unit,
                                order.route,
                              ]
                                .filter(Boolean)
                                .join(" • ")}
                          </p>
                          {order.daily_quantity && (
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {formatNumber(order.daily_quantity)} / day
                              {order.route ? ` • ${order.route}` : ""}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {renderPeriodCells(order, morningScheds, "08:00")}
                        </TableCell>
                        <TableCell className="text-center">
                          {renderPeriodCells(order, afternoonScheds, "13:00")}
                        </TableCell>
                        <TableCell className="text-center">
                          {renderPeriodCells(order, eveningScheds, "18:00")}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="space-y-1.5">
                            {order.special_instructions && (
                              <div className="flex items-start gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-amber-900 dark:text-amber-300">
                                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                                <span className="leading-snug">{order.special_instructions}</span>
                              </div>
                            )}
                            {isHold && order.hold_reason && (
                              <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-rose-800 dark:text-rose-300">
                                <span className="font-medium">On Hold:</span> {order.hold_reason}
                              </div>
                            )}
                            {!order.special_instructions && !(isHold && order.hold_reason) && (
                              <span className="text-muted-foreground/50">—</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right print:hidden">
                          <div className="flex items-center justify-end gap-0.5">
                            {canEdit && (
                              <>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7"
                                  title="Edit medication"
                                  onClick={() => openEditOrderModal(order)}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7"
                                  title="Add schedule time"
                                  onClick={() => openScheduleModal(order)}
                                >
                                  <Clock className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7"
                                  title="Change status"
                                  onClick={() => openStatusModal(order)}
                                >
                                  <PauseCircle className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                            {orderHistory.length > 0 && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7"
                                title="Status history"
                                onClick={() => setHistoryOrder(order)}
                              >
                                <History className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {isAdmin && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                title="Delete medication"
                                onClick={() => setDeleteOrderTarget(order)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const orderSchedules = schedules.filter((s) => s.medication_order_id === order.id);
            const orderHistory = statusHistory.filter((h) => h.medication_order_id === order.id);

            return (
              <Card key={order.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-base">{order.medication_name}</CardTitle>
                        <Badge
                          variant="outline"
                          className={getMedicationStatusBadgeClass(order.status)}
                        >
                          {MEDICATION_STATUS_LABELS[order.status]}
                        </Badge>
                        {order.is_prn && <Badge variant="secondary">PRN</Badge>}
                      </div>
                      <CardDescription className="mt-1">
                        {[
                          order.prescribed_dose
                            ? `${formatNumber(order.prescribed_dose)} ${order.dose_unit}`
                            : order.dose_unit,
                          order.route,
                          order.prescribed_by ? `Prescribed by ${order.prescribed_by}` : null,
                          `Starts ${formatDate(order.start_date)}`,
                          order.end_date ? `Ends ${formatDate(order.end_date)}` : null,
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </CardDescription>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canEdit && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditOrderModal(order)}
                          >
                            <Pencil className="mr-1.5 h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openScheduleModal(order)}
                          >
                            <Clock className="mr-1.5 h-3.5 w-3.5" />
                            Add Schedule
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openStatusModal(order)}
                          >
                            <PauseCircle className="mr-1.5 h-3.5 w-3.5" />
                            Status
                          </Button>
                        </>
                      )}
                      {orderHistory.length > 0 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setHistoryOrder(order)}
                        >
                          <History className="mr-1.5 h-3.5 w-3.5" />
                          History ({orderHistory.length})
                        </Button>
                      )}
                      {isAdmin && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          title="Delete medication"
                          onClick={() => setDeleteOrderTarget(order)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  {order.instructions && (
                    <p className="text-sm text-muted-foreground">{order.instructions}</p>
                  )}

                  {order.special_instructions && (
                    <div className="flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-300">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <div>
                        <span className="font-semibold">Precaution:</span>{" "}
                        {order.special_instructions}
                      </div>
                    </div>
                  )}

                  {order.status === "on_hold" && order.hold_reason && (
                    <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-800 dark:text-rose-300">
                      <span className="font-medium">Hold Reason:</span> {order.hold_reason}
                      {order.expected_resume_at && (
                        <span> • Expected resume: {formatDateTime(order.expected_resume_at)}</span>
                      )}
                    </div>
                  )}

                  {orderSchedules.length > 0 && (
                    <div className="rounded-md border bg-muted/30 p-3">
                      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Dosing Schedules
                      </p>
                      <div className="space-y-2">
                        {orderSchedules.map((sched) => (
                          <div
                            key={sched.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background px-3 py-2 text-sm"
                          >
                            <div className="flex flex-wrap items-center gap-2.5">
                              <Badge variant={sched.is_active ? "default" : "secondary"}>
                                {formatTime(sched.scheduled_time)}
                              </Badge>
                              <span className="font-medium">
                                {formatNumber(sched.dose_amount)} {sched.dose_unit}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {formatDaysOfWeek(sched.days_of_week)}
                              </span>
                              {!sched.is_active && (
                                <Badge variant="outline" className="text-xs">
                                  Paused
                                </Badge>
                              )}
                            </div>
                            {canEdit && (
                              <div className="flex items-center gap-2">
                                <Switch
                                  checked={sched.is_active}
                                  disabled={togglingScheduleId === sched.id}
                                  onCheckedChange={() => handleToggleScheduleActive(sched)}
                                />
                                {isAdmin && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                    onClick={() => setDeleteScheduleTarget(sched)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={orderOpen}
        onOpenChange={(next) => {
          if (isOrderLoading) return;
          setOrderOpen(next);
          if (!next) setEditingOrder(null);
        }}
      >
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingOrder ? "Edit Medication Order" : "New Medication & Schedule"}
            </DialogTitle>
            <DialogDescription>
              {editingOrder
                ? "Update prescription details, administration method, and hold precautions."
                : "Enter the prescription details and Morning, Afternoon, and Evening schedule from your doctor's home instruction slip."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveOrder} className="space-y-4">
            {catalog.length > 0 && (
              <div className="grid gap-1.5">
                <Label>Select from Catalog (optional)</Label>
                <Select value={selectedCatalogId} onValueChange={handleCatalogPick}>
                  <SelectTrigger>
                    <SelectValue placeholder="Custom medication" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="custom">Custom medication</SelectItem>
                    {catalog.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {[
                          c.generic_name,
                          c.brand_name ? `(${c.brand_name})` : null,
                          c.strength,
                          c.dosage_form,
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid gap-1.5">
              <Label htmlFor="order-name">Medicine Name *</Label>
              <Input
                id="order-name"
                required
                value={medName}
                onChange={(e) => setMedName(e.target.value)}
                placeholder="e.g., Clonidine 75mg Tablet"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="order-dose">Strength</Label>
                <Input
                  id="order-dose"
                  type="number"
                  step="any"
                  min="0.001"
                  value={prescribedDose}
                  onChange={(e) => setPrescribedDose(e.target.value)}
                  placeholder="75"
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Strength Unit *</Label>
                <Select value={doseUnit} onValueChange={setDoseUnit}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STRENGTH_UNITS.map((u) => (
                      <SelectItem key={u} value={u}>
                        {u}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {doseUnit === "Other" && (
                  <Input
                    required
                    value={customDoseUnit}
                    onChange={(e) => setCustomDoseUnit(e.target.value)}
                    placeholder="Custom unit"
                  />
                )}
              </div>
              <div className="grid gap-1.5">
                <Label>Route</Label>
                <Select value={route} onValueChange={setRoute}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select route" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unspecified</SelectItem>
                    {MEDICATION_ROUTES.map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {route === "Other" && (
                  <Input
                    value={customRoute}
                    onChange={(e) => setCustomRoute(e.target.value)}
                    placeholder="Enter route"
                  />
                )}
              </div>
            </div>

            {editingOrder ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="edit-daily-qty">Total Daily Qty</Label>
                  <Input
                    id="edit-daily-qty"
                    type="number"
                    step="any"
                    min="0.001"
                    value={dailyQty}
                    onChange={(e) => setDailyQty(e.target.value)}
                  />
                </div>
                <div className="flex items-center justify-between rounded-md border px-3 py-2">
                  <div>
                    <Label htmlFor="edit-prn" className="text-sm font-medium">
                      PRN (As Needed)
                    </Label>
                    <p className="text-xs text-muted-foreground">No fixed schedule</p>
                  </div>
                  <Switch id="edit-prn" checked={isPrn} onCheckedChange={setIsPrn} />
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-lg border bg-muted/30 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">
                      Administration Schedule (Morning / Afternoon / Evening)
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Pick a frequency preset or add exact times from the instruction slip.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label htmlFor="order-prn" className="text-xs">
                      PRN
                    </Label>
                    <Switch
                      id="order-prn"
                      checked={isPrn}
                      onCheckedChange={(checked) => {
                        setIsPrn(checked);
                        if (checked) setOrderTimes([]);
                      }}
                    />
                  </div>
                </div>

                {!isPrn && (
                  <>
                    <div className="flex flex-wrap gap-1.5">
                      {FREQUENCY_PRESETS.map((preset) => (
                        <Button
                          key={preset.label}
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 bg-background px-2 text-xs"
                          onClick={() => applyFrequencyPreset(preset)}
                        >
                          {preset.label}
                        </Button>
                      ))}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="grid gap-1.5">
                        <Label htmlFor="intake-dose">Dose per Intake</Label>
                        <Input
                          id="intake-dose"
                          type="number"
                          step="any"
                          min="0.001"
                          value={dosePerIntake}
                          onChange={(e) => {
                            setDosePerIntake(e.target.value);
                            syncDailyQty(e.target.value, orderTimes.length);
                          }}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label>Intake Unit</Label>
                        <Select value={intakeUnit} onValueChange={setIntakeUnit}>
                          <SelectTrigger className="bg-background">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STRENGTH_UNITS.map((u) => (
                              <SelectItem key={u} value={u}>
                                {u}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {intakeUnit === "Other" && (
                          <Input
                            value={customIntakeUnit}
                            onChange={(e) => setCustomIntakeUnit(e.target.value)}
                            placeholder="e.g., scoop"
                          />
                        )}
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="order-daily-qty">Total Daily Qty</Label>
                        <Input
                          id="order-daily-qty"
                          type="number"
                          step="any"
                          min="0.001"
                          value={dailyQty}
                          onChange={(e) => setDailyQty(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Input
                          type="time"
                          value={newTimeInput}
                          onChange={(e) => setNewTimeInput(e.target.value)}
                          className="h-8 w-36 bg-background"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="h-8"
                          onClick={handleAddOrderTime}
                        >
                          <Plus className="mr-1 h-3.5 w-3.5" />
                          Add Time
                        </Button>
                      </div>

                      {orderTimes.length > 0 && (
                        <div className="grid gap-2 sm:grid-cols-3">
                          {(
                            [
                              { key: "morning", label: "Morning" },
                              { key: "afternoon", label: "Afternoon" },
                              { key: "evening", label: "Evening" },
                            ] as const
                          ).map((bucket) => {
                            const bucketTimes = orderTimes.filter(
                              (t) => getTimePeriod(t) === bucket.key
                            );
                            return (
                              <div
                                key={bucket.key}
                                className="rounded-md border bg-background p-2"
                              >
                                <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">
                                  {bucket.label}
                                </p>
                                {bucketTimes.length === 0 ? (
                                  <p className="text-xs text-muted-foreground/50">—</p>
                                ) : (
                                  <div className="flex flex-wrap gap-1">
                                    {bucketTimes.map((t) => (
                                      <Badge
                                        key={t}
                                        variant="secondary"
                                        className="gap-1 pr-1 font-mono text-xs"
                                      >
                                        {formatTime(t)}
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveOrderTime(t)}
                                          className="rounded-full p-0.5 hover:bg-muted-foreground/20"
                                        >
                                          <X className="h-2.5 w-2.5" />
                                        </button>
                                      </Badge>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-xs text-muted-foreground">Days:</span>
                      {WEEKDAYS.map((day) => {
                        const selected = orderDays.includes(day.value);
                        return (
                          <Button
                            key={day.value}
                            type="button"
                            size="sm"
                            variant={selected ? "default" : "outline"}
                            onClick={() => toggleOrderDay(day.value)}
                            className="h-7 px-2 text-[11px]"
                          >
                            {day.short}
                          </Button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="order-start">Start Date *</Label>
                <Input
                  id="order-start"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="order-end">End Date</Label>
                <Input
                  id="order-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="order-prescriber">Prescribed By</Label>
                <Input
                  id="order-prescriber"
                  value={prescribedBy}
                  onChange={(e) => setPrescribedBy(e.target.value)}
                  placeholder="Dr. Maralit"
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="order-instructions">Method of Administration</Label>
              <Input
                id="order-instructions"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g., Take one tablet every 8 hrs, orally"
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="order-special">Other Instructions / Precautions</Label>
              <Textarea
                id="order-special"
                rows={2}
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="e.g., HOLD IF SYSTOLIC BP IS LESS THAN OR EQUAL TO 120 / Dissolve in 1/2 glass of water"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isOrderLoading}
                onClick={() => setOrderOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isOrderLoading}>
                {isOrderLoading && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {isOrderLoading
                  ? "Saving..."
                  : editingOrder
                    ? "Save Changes"
                    : "Save Medication"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(scheduleOrder)}
        onOpenChange={(v) => !isScheduleLoading && !v && setScheduleOrder(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Dosing Schedule</DialogTitle>
            <DialogDescription>{scheduleOrder?.medication_name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSchedule} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="sched-time">Time *</Label>
                <Input
                  id="sched-time"
                  type="time"
                  required
                  value={schedTime}
                  onChange={(e) => setSchedTime(e.target.value)}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="sched-dose">Dose *</Label>
                <Input
                  id="sched-dose"
                  type="number"
                  step="any"
                  min="0.001"
                  required
                  value={schedDose}
                  onChange={(e) => setSchedDose(e.target.value)}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Unit *</Label>
                <Select value={schedUnit} onValueChange={setSchedUnit}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STRENGTH_UNITS.map((u) => (
                      <SelectItem key={u} value={u}>
                        {u}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {schedUnit === "Other" && (
                  <Input
                    required
                    value={customSchedUnit}
                    onChange={(e) => setCustomSchedUnit(e.target.value)}
                    placeholder="Custom unit"
                  />
                )}
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label>Days of Week</Label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((day) => {
                  const selected = schedDays.includes(day.value);
                  return (
                    <Button
                      key={day.value}
                      type="button"
                      size="sm"
                      variant={selected ? "default" : "outline"}
                      onClick={() => toggleDay(day.value)}
                      className="h-8 px-2.5 text-xs"
                    >
                      {day.short}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="sched-start">Start Date *</Label>
                <Input
                  id="sched-start"
                  type="date"
                  required
                  value={schedStart}
                  onChange={(e) => setSchedStart(e.target.value)}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="sched-end">End Date</Label>
                <Input
                  id="sched-end"
                  type="date"
                  value={schedEnd}
                  onChange={(e) => setSchedEnd(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="sched-notes">Instructions</Label>
              <Input
                id="sched-notes"
                value={schedNotes}
                onChange={(e) => setSchedNotes(e.target.value)}
                placeholder="With meals"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isScheduleLoading}
                onClick={() => setScheduleOrder(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isScheduleLoading}>
                {isScheduleLoading && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {isScheduleLoading ? "Saving..." : "Save Schedule"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(statusOrder)}
        onOpenChange={(v) => !isStatusLoading && !v && setStatusOrder(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Medication Status</DialogTitle>
            <DialogDescription>{statusOrder?.medication_name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateStatus} className="space-y-4">
            <div className="grid gap-1.5">
              <Label>New Status</Label>
              <Select
                value={nextStatus}
                onValueChange={(v) => setNextStatus(v as MedicationStatus)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="on_hold">On Hold</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="discontinued">Discontinued</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="status-reason">
                Reason {nextStatus === "on_hold" ? "*" : ""}
              </Label>
              <Textarea
                id="status-reason"
                rows={3}
                required={nextStatus === "on_hold"}
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder="Clinical reason for holding, resuming, or stopping..."
              />
            </div>

            {nextStatus === "on_hold" && (
              <div className="grid gap-1.5">
                <Label htmlFor="resume-at">Expected Resume Time</Label>
                <Input
                  id="resume-at"
                  type="datetime-local"
                  value={expectedResumeAt}
                  onChange={(e) => setExpectedResumeAt(e.target.value)}
                />
              </div>
            )}

            <div className="grid gap-1.5">
              <Label htmlFor="auth-by">Authorized By (Physician/Clinician)</Label>
              <Input
                id="auth-by"
                value={authorizedByName}
                onChange={(e) => setAuthorizedByName(e.target.value)}
                placeholder="Dr. Maralit"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isStatusLoading}
                onClick={() => setStatusOrder(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isStatusLoading}>
                {isStatusLoading && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {isStatusLoading ? "Updating..." : "Confirm Change"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(historyOrder)} onOpenChange={(v) => !v && setHistoryOrder(null)}>
        <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Status History</DialogTitle>
            <DialogDescription>{historyOrder?.medication_name}</DialogDescription>
          </DialogHeader>
          <div className="divide-y">
            {statusHistory
              .filter((h) => h.medication_order_id === historyOrder?.id)
              .map((entry) => (
                <div key={entry.id} className="py-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {entry.previous_status && (
                        <>
                          <Badge variant="outline">
                            {MEDICATION_STATUS_LABELS[entry.previous_status]}
                          </Badge>
                          <span className="text-muted-foreground">→</span>
                        </>
                      )}
                      <Badge
                        variant="outline"
                        className={getMedicationStatusBadgeClass(entry.new_status)}
                      >
                        {MEDICATION_STATUS_LABELS[entry.new_status]}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDateTime(entry.changed_at)}
                    </span>
                  </div>
                  {entry.reason && (
                    <p className="mt-1.5 text-xs text-muted-foreground">{entry.reason}</p>
                  )}
                  {entry.authorized_by_name && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Authorized by: {entry.authorized_by_name}
                    </p>
                  )}
                </div>
              ))}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteOrderTarget)}
        onOpenChange={(open) => !open && setDeleteOrderTarget(null)}
        title="Delete Medication Order"
        description={`Are you sure you want to permanently delete "${deleteOrderTarget?.medication_name}"? Its dosing schedules and pharmacy prices will also be removed.`}
        confirmLabel="Delete Medication"
        loadingLabel="Deleting..."
        isLoading={isDeletingOrder}
        onConfirm={handleConfirmDeleteOrder}
      />

      <ConfirmDialog
        open={Boolean(deleteScheduleTarget)}
        onOpenChange={(open) => !open && setDeleteScheduleTarget(null)}
        title="Remove Dosing Schedule"
        description={`Remove the ${formatTime(deleteScheduleTarget?.scheduled_time)} schedule? Past MAR records will be preserved.`}
        confirmLabel="Remove Schedule"
        loadingLabel="Removing..."
        isLoading={isDeletingSchedule}
        onConfirm={handleConfirmDeleteSchedule}
      />
    </div>
  );
}
