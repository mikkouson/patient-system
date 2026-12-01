"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import { BLOOD_TYPES, SEX_OPTIONS, TIMEZONE_OPTIONS } from "@/lib/clinical";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type PatientRow = Database["public"]["Tables"]["patients"]["Row"];

type PatientFormDialogProps = {
  mode: "create" | "edit";
  patient?: PatientRow;
  trigger: React.ReactNode;
  onSuccess?: (patient: PatientRow) => void;
};

export function PatientFormDialog({
  mode,
  patient,
  trigger,
  onSuccess,
}: PatientFormDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [firstName, setFirstName] = useState(patient?.first_name ?? "");
  const [middleName, setMiddleName] = useState(patient?.middle_name ?? "");
  const [lastName, setLastName] = useState(patient?.last_name ?? "");
  const [birthDate, setBirthDate] = useState(patient?.birth_date ?? "");
  const [sex, setSex] = useState(patient?.sex ?? "none");
  const [bloodType, setBloodType] = useState(patient?.blood_type ?? "none");
  const [timezone, setTimezone] = useState(patient?.timezone ?? "Asia/Manila");
  const [contactNumber, setContactNumber] = useState(patient?.contact_number ?? "");
  const [address, setAddress] = useState(patient?.address ?? "");
  const [emergencyName, setEmergencyName] = useState(patient?.emergency_contact_name ?? "");
  const [emergencyNumber, setEmergencyNumber] = useState(patient?.emergency_contact_number ?? "");
  const [allergies, setAllergies] = useState(patient?.allergies ?? "");
  const [medicalHistory, setMedicalHistory] = useState(patient?.medical_history ?? "");

  const resetForm = () => {
    setFirstName(patient?.first_name ?? "");
    setMiddleName(patient?.middle_name ?? "");
    setLastName(patient?.last_name ?? "");
    setBirthDate(patient?.birth_date ?? "");
    setSex(patient?.sex ?? "none");
    setBloodType(patient?.blood_type ?? "none");
    setTimezone(patient?.timezone ?? "Asia/Manila");
    setContactNumber(patient?.contact_number ?? "");
    setAddress(patient?.address ?? "");
    setEmergencyName(patient?.emergency_contact_name ?? "");
    setEmergencyNumber(patient?.emergency_contact_number ?? "");
    setAllergies(patient?.allergies ?? "");
    setMedicalHistory(patient?.medical_history ?? "");
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      resetForm();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      toast.error("First name and last name are required");
      return;
    }

    setSaving(true);
    const supabase = createClient();

    try {
      const payload = {
        first_name: firstName.trim(),
        middle_name: middleName.trim() || null,
        last_name: lastName.trim(),
        birth_date: birthDate || null,
        sex: sex === "none" ? null : sex,
        blood_type: bloodType === "none" ? null : bloodType,
        timezone: timezone || "UTC",
        contact_number: contactNumber.trim() || null,
        address: address.trim() || null,
        emergency_contact_name: emergencyName.trim() || null,
        emergency_contact_number: emergencyNumber.trim() || null,
        allergies: allergies.trim() || null,
        medical_history: medicalHistory.trim() || null,
      };

      if (mode === "create") {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (userError || !user) throw new Error("Not authenticated");

        const { data, error } = await supabase
          .from("patients")
          .insert({ ...payload, created_by: user.id })
          .select()
          .single();

        if (error) throw error;
        toast.success("Patient profile created");
        setOpen(false);
        onSuccess?.(data);
        router.refresh();
      } else if (patient) {
        const { data, error } = await supabase
          .from("patients")
          .update(payload)
          .eq("id", patient.id)
          .select()
          .single();

        if (error) throw error;
        toast.success("Patient profile updated");
        setOpen(false);
        onSuccess?.(data);
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save patient");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Add New Patient" : "Edit Patient Details"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Create a patient chart. You will automatically be assigned as the care team owner."
              : "Update patient demographics, emergency contact, and clinical notes."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="first-name">First Name *</Label>
              <Input
                id="first-name"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Maria"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="middle-name">Middle Name</Label>
              <Input
                id="middle-name"
                value={middleName}
                onChange={(e) => setMiddleName(e.target.value)}
                placeholder="Cruz"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="last-name">Last Name *</Label>
              <Input
                id="last-name"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Santos"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="grid gap-1.5">
              <Label htmlFor="birth-date">Birth Date</Label>
              <Input
                id="birth-date"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Sex</Label>
              <Select value={sex} onValueChange={setSex}>
                <SelectTrigger>
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unspecified</SelectItem>
                  {SEX_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Blood Type</Label>
              <Select value={bloodType} onValueChange={setBloodType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unknown</SelectItem>
                  {BLOOD_TYPES.map((bt) => (
                    <SelectItem key={bt} value={bt}>
                      {bt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Timezone</Label>
              <Select value={timezone} onValueChange={setTimezone}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <SelectItem key={tz} value={tz}>
                      {tz}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="contact-number">Contact Number</Label>
              <Input
                id="contact-number"
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="+63 917 000 0000"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="City, Province"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="emergency-name">Emergency Contact Name</Label>
              <Input
                id="emergency-name"
                value={emergencyName}
                onChange={(e) => setEmergencyName(e.target.value)}
                placeholder="Juan Santos"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="emergency-number">Emergency Contact Number</Label>
              <Input
                id="emergency-number"
                value={emergencyNumber}
                onChange={(e) => setEmergencyNumber(e.target.value)}
                placeholder="+63 917 111 2222"
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="allergies">Known Allergies</Label>
            <Textarea
              id="allergies"
              rows={2}
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              placeholder="e.g., Penicillin, Sulfa drugs, Shellfish"
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="medical-history">Medical History</Label>
            <Textarea
              id="medical-history"
              rows={3}
              value={medicalHistory}
              onChange={(e) => setMedicalHistory(e.target.value)}
              placeholder="Chronic conditions, prior surgeries, physician notes..."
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
              {saving
                ? "Saving..."
                : mode === "create"
                  ? "Create Patient"
                  : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
