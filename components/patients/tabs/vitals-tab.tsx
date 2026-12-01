"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import {
  canEditClinical,
  canManageAdmin,
  formatDateTime,
  formatNumber,
  VITAL_TYPE_META,
  type MembershipRole,
  type VitalType,
} from "@/lib/clinical";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  DialogTrigger,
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

type VitalRow = Database["public"]["Tables"]["vital_signs"]["Row"];

type VitalsTabProps = {
  patientId: string;
  userId: string;
  role: MembershipRole | null;
  vitals: VitalRow[];
  profileMap: Record<string, string>;
};

const VITAL_TYPES = Object.keys(VITAL_TYPE_META) as VitalType[];

function formatVitalReading(vital: VitalRow): string {
  if (vital.vital_type === "blood_pressure") {
    return `${vital.systolic}/${vital.diastolic} ${vital.unit}`;
  }
  return `${formatNumber(vital.numeric_value)} ${vital.unit}`;
}

export function VitalsTab({
  patientId,
  userId,
  role,
  vitals,
  profileMap,
}: VitalsTabProps) {
  const router = useRouter();
  const canEdit = canEditClinical(role);
  const isAdmin = canManageAdmin(role);

  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VitalRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [vitalType, setVitalType] = useState<VitalType>("blood_pressure");
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [numericValue, setNumericValue] = useState("");
  const [unit, setUnit] = useState(VITAL_TYPE_META.blood_pressure.defaultUnit);
  const [measuredAt, setMeasuredAt] = useState(() => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  });
  const [notes, setNotes] = useState("");

  const latestByType = new Map<VitalType, VitalRow>();
  for (const v of vitals) {
    if (!latestByType.has(v.vital_type)) {
      latestByType.set(v.vital_type, v);
    }
  }

  const filtered =
    typeFilter === "all" ? vitals : vitals.filter((v) => v.vital_type === typeFilter);

  const handleVitalTypeChange = (next: VitalType) => {
    setVitalType(next);
    setUnit(VITAL_TYPE_META[next].defaultUnit);
    setSystolic("");
    setDiastolic("");
    setNumericValue("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const supabase = createClient();

    try {
      const payload: Database["public"]["Tables"]["vital_signs"]["Insert"] = {
        patient_id: patientId,
        vital_type: vitalType,
        unit: unit.trim() || VITAL_TYPE_META[vitalType].defaultUnit,
        measured_at: new Date(measuredAt).toISOString(),
        recorded_by: userId,
        notes: notes.trim() || null,
      };

      if (vitalType === "blood_pressure") {
        const sys = Number(systolic);
        const dia = Number(diastolic);
        if (!sys || !dia || sys <= dia) {
          throw new Error("Enter valid systolic and diastolic values (systolic > diastolic)");
        }
        payload.systolic = sys;
        payload.diastolic = dia;
        payload.numeric_value = null;
      } else {
        if (numericValue === "" || Number.isNaN(Number(numericValue))) {
          throw new Error("Enter a valid numeric reading");
        }
        payload.numeric_value = Number(numericValue);
        payload.systolic = null;
        payload.diastolic = null;
      }

      const { error } = await supabase.from("vital_signs").insert(payload);
      if (error) throw error;
      toast.success("Vital sign recorded");
      setOpen(false);
      setSystolic("");
      setDiastolic("");
      setNumericValue("");
      setNotes("");
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to record vital sign");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from("vital_signs")
        .delete()
        .eq("id", deleteTarget.id);
      if (error) throw error;
      toast.success("Vital reading deleted");
      setDeleteTarget(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to delete vital reading");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {VITAL_TYPES.map((vt) => {
          const latest = latestByType.get(vt);
          return (
            <Card key={vt}>
              <CardHeader className="pb-1.5">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {VITAL_TYPE_META[vt].label}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl font-bold">
                  {latest ? formatVitalReading(latest) : "—"}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {latest ? formatDateTime(latest.measured_at) : "No reading yet"}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-full sm:w-56">
            <SelectValue placeholder="Filter by vital type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Vital Types</SelectItem>
            {VITAL_TYPES.map((vt) => (
              <SelectItem key={vt} value={vt}>
                {VITAL_TYPE_META[vt].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {canEdit && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-1.5 h-4 w-4" />
                Record Vital Sign
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Record Vital Sign</DialogTitle>
                <DialogDescription>
                  Log a timestamped vital measurement for this patient.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-1.5">
                  <Label>Vital Type *</Label>
                  <Select
                    value={vitalType}
                    onValueChange={(v) => handleVitalTypeChange(v as VitalType)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {VITAL_TYPES.map((vt) => (
                        <SelectItem key={vt} value={vt}>
                          {VITAL_TYPE_META[vt].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {vitalType === "blood_pressure" ? (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="grid gap-1.5">
                      <Label htmlFor="bp-sys">Systolic *</Label>
                      <Input
                        id="bp-sys"
                        type="number"
                        min="1"
                        required
                        value={systolic}
                        onChange={(e) => setSystolic(e.target.value)}
                        placeholder="120"
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="bp-dia">Diastolic *</Label>
                      <Input
                        id="bp-dia"
                        type="number"
                        min="1"
                        required
                        value={diastolic}
                        onChange={(e) => setDiastolic(e.target.value)}
                        placeholder="80"
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="vital-unit">Unit *</Label>
                      <Input
                        id="vital-unit"
                        required
                        value={unit}
                        onChange={(e) => setUnit(e.target.value)}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="vital-val">Reading *</Label>
                      <Input
                        id="vital-val"
                        type="number"
                        step="any"
                        required
                        value={numericValue}
                        onChange={(e) => setNumericValue(e.target.value)}
                        placeholder={VITAL_TYPE_META[vitalType].placeholder}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="vital-unit">Unit *</Label>
                      <Input
                        id="vital-unit"
                        required
                        value={unit}
                        onChange={(e) => setUnit(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <div className="grid gap-1.5">
                  <Label htmlFor="vital-time">Measured At *</Label>
                  <Input
                    id="vital-time"
                    type="datetime-local"
                    required
                    value={measuredAt}
                    onChange={(e) => setMeasuredAt(e.target.value)}
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="vital-notes">Notes</Label>
                  <Textarea
                    id="vital-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Resting / fasting / post-medication..."
                  />
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={() => setOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                    {saving ? "Saving..." : "Save Reading"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Activity className="h-8 w-8 text-muted-foreground/60" />
              <p className="mt-3 text-sm font-medium">No vital signs logged</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Record blood pressure, heart rate, temperature, SpO2, glucose, or weight.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vital</TableHead>
                  <TableHead>Reading</TableHead>
                  <TableHead>Measured At</TableHead>
                  <TableHead className="hidden md:table-cell">Recorded By</TableHead>
                  <TableHead className="hidden lg:table-cell">Notes</TableHead>
                  {isAdmin && <TableHead className="w-10" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="font-medium">
                      {VITAL_TYPE_META[v.vital_type].label}
                    </TableCell>
                    <TableCell className="font-semibold">{formatVitalReading(v)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(v.measured_at)}
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                      {v.recorded_by ? profileMap[v.recorded_by] ?? "Caregiver" : "—"}
                    </TableCell>
                    <TableCell className="hidden max-w-xs truncate text-xs text-muted-foreground lg:table-cell">
                      {v.notes || "—"}
                    </TableCell>
                    {isAdmin && (
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => setDeleteTarget(v)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => !next && setDeleteTarget(null)}
        title="Delete Vital Reading"
        description={`Delete this ${deleteTarget ? VITAL_TYPE_META[deleteTarget.vital_type].label : "vital"} measurement? This action cannot be undone.`}
        confirmLabel="Delete Reading"
        loadingLabel="Deleting..."
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
