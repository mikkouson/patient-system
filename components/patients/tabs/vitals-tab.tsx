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

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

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

  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [heartRate, setHeartRate] = useState("");
  const [temperature, setTemperature] = useState("");
  const [tempUnit, setTempUnit] = useState("°C");
  const [spo2, setSpo2] = useState("");
  const [respiratoryRate, setRespiratoryRate] = useState("");
  const [bloodGlucose, setBloodGlucose] = useState("");
  const [glucoseUnit, setGlucoseUnit] = useState("mg/dL");
  const [weight, setWeight] = useState("");
  const [weightUnit, setWeightUnit] = useState("kg");
  const [measuredAt, setMeasuredAt] = useState(() => toLocalDateTimeInput(new Date()));
  const [notes, setNotes] = useState("");

  const latestByType = new Map<VitalType, VitalRow>();
  for (const v of vitals) {
    if (!latestByType.has(v.vital_type)) {
      latestByType.set(v.vital_type, v);
    }
  }

  const filtered =
    typeFilter === "all" ? vitals : vitals.filter((v) => v.vital_type === typeFilter);

  const hasBp = systolic.trim() !== "" || diastolic.trim() !== "";
  const filledCount =
    (hasBp ? 1 : 0) +
    (heartRate.trim() !== "" ? 1 : 0) +
    (temperature.trim() !== "" ? 1 : 0) +
    (spo2.trim() !== "" ? 1 : 0) +
    (respiratoryRate.trim() !== "" ? 1 : 0) +
    (bloodGlucose.trim() !== "" ? 1 : 0) +
    (weight.trim() !== "" ? 1 : 0);

  const openModal = () => {
    setSystolic("");
    setDiastolic("");
    setHeartRate("");
    setTemperature("");
    setSpo2("");
    setRespiratoryRate("");
    setBloodGlucose("");
    setWeight("");
    setNotes("");
    setMeasuredAt(toLocalDateTimeInput(new Date()));
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const measuredIso = new Date(measuredAt).toISOString();
    const trimmedNotes = notes.trim() || null;
    const rows: Database["public"]["Tables"]["vital_signs"]["Insert"][] = [];

    if (hasBp) {
      const sys = Number(systolic);
      const dia = Number(diastolic);
      if (!sys || !dia || sys <= dia) {
        toast.error("Blood pressure requires valid systolic and diastolic values (systolic > diastolic)");
        return;
      }
      rows.push({
        patient_id: patientId,
        vital_type: "blood_pressure",
        systolic: sys,
        diastolic: dia,
        numeric_value: null,
        unit: "mmHg",
        measured_at: measuredIso,
        recorded_by: userId,
        notes: trimmedNotes,
      });
    }

    const numericEntries: Array<{
      type: Exclude<VitalType, "blood_pressure">;
      raw: string;
      unit: string;
    }> = [
      { type: "heart_rate", raw: heartRate, unit: "bpm" },
      { type: "temperature", raw: temperature, unit: tempUnit },
      { type: "spo2", raw: spo2, unit: "%" },
      { type: "respiratory_rate", raw: respiratoryRate, unit: "breaths/min" },
      { type: "blood_glucose", raw: bloodGlucose, unit: glucoseUnit },
      { type: "weight", raw: weight, unit: weightUnit },
    ];

    for (const entry of numericEntries) {
      if (entry.raw.trim() === "") continue;
      const val = Number(entry.raw);
      if (Number.isNaN(val)) {
        toast.error(`Enter a valid number for ${VITAL_TYPE_META[entry.type].label}`);
        return;
      }
      rows.push({
        patient_id: patientId,
        vital_type: entry.type,
        systolic: null,
        diastolic: null,
        numeric_value: val,
        unit: entry.unit,
        measured_at: measuredIso,
        recorded_by: userId,
        notes: trimmedNotes,
      });
    }

    if (rows.length === 0) {
      toast.error("Enter at least one vital sign reading");
      return;
    }

    setSaving(true);
    const supabase = createClient();
    try {
      const { error } = await supabase.from("vital_signs").insert(rows);
      if (error) throw error;
      toast.success(
        `Saved ${rows.length} vital ${rows.length === 1 ? "reading" : "readings"}`
      );
      setOpen(false);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to record vital signs");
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
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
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
          <Button size="sm" onClick={openModal}>
            <Plus className="mr-1.5 h-4 w-4" />
            Record Vital Signs
          </Button>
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
            <>
              <div className="divide-y md:hidden">
                {filtered.map((v) => (
                  <div key={v.id} className="space-y-1 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">
                          {VITAL_TYPE_META[v.vital_type].label}
                        </p>
                        <p className="text-base font-bold">{formatVitalReading(v)}</p>
                      </div>
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => setDeleteTarget(v)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(v.measured_at)}
                      {v.recorded_by ? ` • ${profileMap[v.recorded_by] ?? "Caregiver"}` : ""}
                    </p>
                    {v.notes && <p className="text-xs text-muted-foreground">{v.notes}</p>}
                  </div>
                ))}
              </div>

              <div className="hidden md:block">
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
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={(next) => !saving && setOpen(next)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Record Vital Signs</DialogTitle>
            <DialogDescription>
              Fill in any vitals taken during this check — leave unused fields blank.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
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

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border p-3 sm:col-span-2">
                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Blood Pressure (mmHg)
                </Label>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <div className="grid gap-1">
                    <Label htmlFor="bp-sys" className="text-xs">
                      Systolic
                    </Label>
                    <Input
                      id="bp-sys"
                      type="number"
                      min="1"
                      value={systolic}
                      onChange={(e) => setSystolic(e.target.value)}
                      placeholder="120"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor="bp-dia" className="text-xs">
                      Diastolic
                    </Label>
                    <Input
                      id="bp-dia"
                      type="number"
                      min="1"
                      value={diastolic}
                      onChange={(e) => setDiastolic(e.target.value)}
                      placeholder="80"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-1.5 rounded-lg border p-3">
                <Label htmlFor="vital-hr" className="text-xs font-medium">
                  Heart Rate (bpm)
                </Label>
                <Input
                  id="vital-hr"
                  type="number"
                  step="any"
                  min="0"
                  value={heartRate}
                  onChange={(e) => setHeartRate(e.target.value)}
                  placeholder="72"
                />
              </div>

              <div className="grid gap-1.5 rounded-lg border p-3">
                <Label htmlFor="vital-spo2" className="text-xs font-medium">
                  SpO2 (%)
                </Label>
                <Input
                  id="vital-spo2"
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  value={spo2}
                  onChange={(e) => setSpo2(e.target.value)}
                  placeholder="98"
                />
              </div>

              <div className="grid gap-1.5 rounded-lg border p-3">
                <Label htmlFor="vital-temp" className="text-xs font-medium">
                  Temperature
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="vital-temp"
                    type="number"
                    step="any"
                    value={temperature}
                    onChange={(e) => setTemperature(e.target.value)}
                    placeholder={tempUnit === "°C" ? "36.8" : "98.2"}
                  />
                  <Select value={tempUnit} onValueChange={setTempUnit}>
                    <SelectTrigger className="w-20">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="°C">°C</SelectItem>
                      <SelectItem value="°F">°F</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-1.5 rounded-lg border p-3">
                <Label htmlFor="vital-rr" className="text-xs font-medium">
                  Respiratory Rate (breaths/min)
                </Label>
                <Input
                  id="vital-rr"
                  type="number"
                  step="any"
                  min="0"
                  value={respiratoryRate}
                  onChange={(e) => setRespiratoryRate(e.target.value)}
                  placeholder="16"
                />
              </div>

              <div className="grid gap-1.5 rounded-lg border p-3">
                <Label htmlFor="vital-bg" className="text-xs font-medium">
                  Blood Glucose
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="vital-bg"
                    type="number"
                    step="any"
                    min="0"
                    value={bloodGlucose}
                    onChange={(e) => setBloodGlucose(e.target.value)}
                    placeholder={glucoseUnit === "mg/dL" ? "95" : "5.3"}
                  />
                  <Select value={glucoseUnit} onValueChange={setGlucoseUnit}>
                    <SelectTrigger className="w-24">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mg/dL">mg/dL</SelectItem>
                      <SelectItem value="mmol/L">mmol/L</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-1.5 rounded-lg border p-3">
                <Label htmlFor="vital-weight" className="text-xs font-medium">
                  Weight
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="vital-weight"
                    type="number"
                    step="any"
                    min="0"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder={weightUnit === "kg" ? "65.5" : "144"}
                  />
                  <Select value={weightUnit} onValueChange={setWeightUnit}>
                    <SelectTrigger className="w-20">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="kg">kg</SelectItem>
                      <SelectItem value="lb">lb</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="vital-notes">Notes (applies to all readings above)</Label>
              <Textarea
                id="vital-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Resting / fasting / before morning meds..."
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
              <Button type="submit" disabled={saving || filledCount === 0}>
                {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {saving
                  ? "Saving..."
                  : filledCount > 0
                    ? `Save ${filledCount} ${filledCount === 1 ? "Reading" : "Readings"}`
                    : "Save Readings"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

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
