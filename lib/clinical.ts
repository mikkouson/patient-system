import type { Database } from "@/lib/supabase/database.types";

export type MembershipRole = Database["public"]["Enums"]["membership_role"];
export type MembershipStatus = Database["public"]["Enums"]["membership_status"];
export type MedicationStatus = Database["public"]["Enums"]["medication_status"];
export type AdministrationStatus = Database["public"]["Enums"]["administration_status"];
export type StockMovementType = Database["public"]["Enums"]["stock_movement_type"];
export type VitalType = Database["public"]["Enums"]["vital_type"];
export type DocumentType = Database["public"]["Enums"]["document_type"];

export const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

export const DOSAGE_FORMS = [
  "Tablet",
  "Capsule",
  "Nebule",
  "Syrup",
  "Suspension",
  "Solution",
  "Drops",
  "Injection",
  "Pen / Prefilled Syringe",
  "Inhaler",
  "Cream",
  "Ointment",
  "Gel",
  "Patch",
  "Suppository",
  "Powder",
  "Sachet",
  "Lozenge",
  "Spray",
  "Other",
] as const;

export const MEDICATION_ROUTES = [
  "Oral",
  "Inhalation / Nebulization",
  "Subcutaneous",
  "Intramuscular",
  "Intravenous",
  "Sublingual",
  "Topical",
  "Ophthalmic",
  "Otic",
  "Nasal",
  "Rectal",
  "Transdermal",
  "Other",
] as const;

export const STRENGTH_UNITS = [
  "mg",
  "mcg",
  "g",
  "mL",
  "mg/mL",
  "mcg/mL",
  "mg/5mL",
  "IU",
  "Unit",
  "mEq",
  "%",
  "tablet",
  "capsule",
  "nebule",
  "drop",
  "puff",
  "sachet",
  "patch",
  "Other",
] as const;

export function parseStrength(raw: string | null | undefined): {
  value: string;
  unit: string;
  customUnit: string;
} {
  if (!raw) return { value: "", unit: "mg", customUnit: "" };
  const match = raw.trim().match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  if (!match) return { value: "", unit: "mg", customUnit: "" };
  const numericPart = match[1];
  const unitPart = match[2].trim();
  if (!unitPart) return { value: numericPart, unit: "mg", customUnit: "" };
  const known = STRENGTH_UNITS.find(
    (u) => u !== "Other" && u.toLowerCase() === unitPart.toLowerCase()
  );
  if (known) {
    return { value: numericPart, unit: known, customUnit: "" };
  }
  return { value: numericPart, unit: "Other", customUnit: unitPart };
}

export const SEX_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
] as const;

export const TIMEZONE_OPTIONS = [
  "UTC",
  "Asia/Manila",
  "Asia/Singapore",
  "Asia/Tokyo",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
  "Australia/Sydney",
] as const;

export const WEEKDAYS = [
  { value: 1, short: "Mon", label: "Monday" },
  { value: 2, short: "Tue", label: "Tuesday" },
  { value: 3, short: "Wed", label: "Wednesday" },
  { value: 4, short: "Thu", label: "Thursday" },
  { value: 5, short: "Fri", label: "Friday" },
  { value: 6, short: "Sat", label: "Saturday" },
  { value: 7, short: "Sun", label: "Sunday" },
] as const;

export const MEDICATION_STATUS_LABELS: Record<MedicationStatus, string> = {
  active: "Active",
  on_hold: "On Hold",
  completed: "Completed",
  discontinued: "Discontinued",
};

export const ADMINISTRATION_STATUS_LABELS: Record<AdministrationStatus, string> = {
  administered: "Administered",
  missed: "Missed",
  skipped: "Skipped",
  refused: "Refused",
  held: "Held",
};

export const STOCK_MOVEMENT_LABELS: Record<StockMovementType, string> = {
  purchase: "Purchase",
  restock: "Restock",
  dispensed: "Dispensed",
  adjustment: "Adjustment",
  expired: "Expired",
  damaged: "Damaged",
  returned: "Returned",
};

export const VITAL_TYPE_META: Record<VitalType, { label: string; defaultUnit: string; placeholder: string }> = {
  blood_pressure: { label: "Blood Pressure", defaultUnit: "mmHg", placeholder: "120/80" },
  heart_rate: { label: "Heart Rate", defaultUnit: "bpm", placeholder: "72" },
  temperature: { label: "Temperature", defaultUnit: "°C", placeholder: "36.8" },
  spo2: { label: "SpO2", defaultUnit: "%", placeholder: "98" },
  respiratory_rate: { label: "Respiratory Rate", defaultUnit: "breaths/min", placeholder: "16" },
  blood_glucose: { label: "Blood Glucose", defaultUnit: "mg/dL", placeholder: "95" },
  weight: { label: "Weight", defaultUnit: "kg", placeholder: "65.5" },
};

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  prescription: "Prescription",
  medical_certificate: "Medical Certificate",
  clinical_abstract: "Clinical Abstract",
  laboratory_result: "Laboratory Result",
  medical_record: "Medical Record",
  other: "Other",
};

export const CARE_NOTE_CATEGORIES = [
  { value: "feeding", label: "Feeding" },
  { value: "turning", label: "Turning" },
  { value: "neb", label: "Nebulization" },
  { value: "suction", label: "Suctioning" },
  { value: "urine_drain", label: "Urine Drain" },
  { value: "pt", label: "Physical Therapy (PT)" },
  { value: "output_hygiene", label: "Output / Hygiene" },
  { value: "observation", label: "Observation" },
  { value: "symptom", label: "Symptom" },
  { value: "handoff", label: "Shift Handoff" },
  { value: "incident", label: "Incident" },
  { value: "general", label: "General" },
] as const;

export const ROLE_LABELS: Record<MembershipRole, string> = {
  owner: "Owner",
  admin: "Admin",
  caregiver: "Caregiver",
  viewer: "Viewer",
};

export function canEditClinical(role: MembershipRole | null | undefined): boolean {
  return role === "owner" || role === "admin" || role === "caregiver";
}

export function canManageAdmin(role: MembershipRole | null | undefined): boolean {
  return role === "owner" || role === "admin";
}

export function formatPatientName(patient: {
  first_name: string;
  middle_name?: string | null;
  last_name: string;
}): string {
  return [patient.first_name, patient.middle_name, patient.last_name]
    .filter(Boolean)
    .join(" ");
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function calculateAge(birthDate: string | null | undefined): number | null {
  if (!birthDate) return null;
  const dob = new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatTime(timeStr: string | null | undefined): string {
  if (!timeStr) return "—";
  const [hoursStr, minutesStr] = timeStr.split(":");
  const hours = Number(hoursStr);
  const minutes = Number(minutesStr);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return timeStr;
  if (hours === 12 && minutes === 0) return "12:00 NN";
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${period}`;
}

export function getTimePeriod(timeStr: string): "morning" | "afternoon" | "evening" {
  const [hoursStr] = timeStr.split(":");
  const hours = Number(hoursStr);
  if (Number.isNaN(hours) || hours < 12) return "morning";
  if (hours < 18) return "afternoon";
  return "evening";
}

export function formatDaysOfWeek(days: number[]): string {
  if (days.length === 7) return "Every day";
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.join(",") === "1,2,3,4,5") return "Weekdays";
  if (sorted.join(",") === "6,7") return "Weekends";
  return sorted
    .map((d) => WEEKDAYS.find((w) => w.value === d)?.short ?? String(d))
    .join(", ");
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatNumber(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.?0+$/, "");
}

export function formatCurrency(value: number | string | null | undefined, currency = "PHP"): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  const symbol = currency === "PHP" ? "₱" : currency === "USD" ? "$" : `${currency} `;
  return `${symbol}${num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function getMedicationStatusBadgeClass(status: MedicationStatus): string {
  switch (status) {
    case "active":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
    case "on_hold":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400";
    case "completed":
      return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400";
    case "discontinued":
      return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400";
  }
}

export function getAdministrationStatusBadgeClass(status: AdministrationStatus): string {
  switch (status) {
    case "administered":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
    case "missed":
      return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400";
    case "skipped":
      return "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300";
    case "refused":
      return "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-400";
    case "held":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400";
  }
}

export function getMovementBadgeClass(type: StockMovementType): string {
  switch (type) {
    case "purchase":
    case "restock":
    case "returned":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
    case "dispensed":
      return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400";
    case "expired":
    case "damaged":
      return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400";
    case "adjustment":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400";
  }
}

export function getRoleBadgeClass(role: MembershipRole): string {
  switch (role) {
    case "owner":
      return "border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-400";
    case "admin":
      return "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-400";
    case "caregiver":
      return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400";
    case "viewer":
      return "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300";
  }
}
