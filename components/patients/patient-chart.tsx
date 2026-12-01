"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ClipboardList,
  FileText,
  FolderOpen,
  Package,
  Pencil,
  Phone,
  Pill,
  Store,
  Users,
} from "lucide-react";
import type { Database } from "@/lib/supabase/database.types";
import {
  calculateAge,
  canManageAdmin,
  formatDate,
  formatDateTime,
  formatNumber,
  formatPatientName,
  getInitials,
  getRoleBadgeClass,
  ROLE_LABELS,
  VITAL_TYPE_META,
  type MembershipRole,
} from "@/lib/clinical";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PatientFormDialog } from "@/components/patients/patient-form-dialog";
import { MedicationsTab } from "@/components/patients/tabs/medications-tab";
import { MarTab } from "@/components/patients/tabs/mar-tab";
import { InventoryTab } from "@/components/patients/tabs/inventory-tab";
import { VitalsTab } from "@/components/patients/tabs/vitals-tab";
import { CareNotesTab } from "@/components/patients/tabs/care-notes-tab";
import { DocumentsTab } from "@/components/patients/tabs/documents-tab";
import { TeamTab } from "@/components/patients/tabs/team-tab";
import { PharmacyPricesTab } from "@/components/patients/tabs/pharmacy-prices-tab";

type PatientChartProps = {
  patient: Database["public"]["Tables"]["patients"]["Row"];
  currentUserId: string;
  currentRole: MembershipRole | null;
  initialTab?: string;
  orders: Database["public"]["Tables"]["medication_orders"]["Row"][];
  schedules: Database["public"]["Tables"]["medication_schedules"]["Row"][];
  statusHistory: Database["public"]["Tables"]["medication_status_history"]["Row"][];
  administrations: Database["public"]["Tables"]["medication_administrations"]["Row"][];
  inventory: Database["public"]["Tables"]["inventory_items"]["Row"][];
  movements: Database["public"]["Tables"]["stock_movements"]["Row"][];
  pharmacies: Database["public"]["Tables"]["pharmacies"]["Row"][];
  pharmacyPrices: Database["public"]["Tables"]["medication_pharmacy_prices"]["Row"][];
  vitals: Database["public"]["Tables"]["vital_signs"]["Row"][];
  careNotes: Database["public"]["Tables"]["care_notes"]["Row"][];
  noteImageUrls: Record<string, string>;
  documents: Database["public"]["Tables"]["medical_documents"]["Row"][];
  memberships: Database["public"]["Tables"]["patient_memberships"]["Row"][];
  auditLogs: Database["public"]["Tables"]["audit_logs"]["Row"][];
  catalog: Database["public"]["Tables"]["medication_catalog"]["Row"][];
  profileMap: Record<string, string>;
};

const VALID_TABS = new Set([
  "overview",
  "medications",
  "mar",
  "inventory",
  "prices",
  "vitals",
  "notes",
  "documents",
  "team",
]);

export function PatientChart({
  patient,
  currentUserId,
  currentRole,
  initialTab,
  orders,
  schedules,
  statusHistory,
  administrations,
  inventory,
  movements,
  pharmacies,
  pharmacyPrices,
  vitals,
  careNotes,
  noteImageUrls,
  documents,
  memberships,
  auditLogs,
  catalog,
  profileMap,
}: PatientChartProps) {
  const [activeTab, setActiveTab] = useState(
    initialTab && VALID_TABS.has(initialTab) ? initialTab : "overview"
  );

  const fullName = formatPatientName(patient);
  const age = calculateAge(patient.birth_date);
  const isAdmin = canManageAdmin(currentRole);

  const activeMeds = orders.filter((o) => o.status === "active");
  const lowStockCount = inventory.filter(
    (item) => Number(item.current_stock) <= Number(item.minimum_stock)
  ).length;
  const latestVital = vitals[0] ?? null;

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-3 text-muted-foreground">
          <Link href="/dashboard/patients">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Patients
          </Link>
        </Button>

        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                <Avatar className="h-12 w-12 shrink-0 sm:h-14 sm:w-14">
                  <AvatarFallback className="bg-primary/10 text-base font-semibold text-primary sm:text-lg">
                    {getInitials(fullName)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="break-words text-xl font-bold tracking-tight sm:text-2xl">
                      {fullName}
                    </h1>
                    {currentRole && (
                      <Badge variant="outline" className={getRoleBadgeClass(currentRole)}>
                        {ROLE_LABELS[currentRole]}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground sm:text-sm">
                    {patient.birth_date && (
                      <span>
                        DOB {formatDate(patient.birth_date)}
                        {age !== null ? ` (${age} yrs)` : ""}
                      </span>
                    )}
                    {patient.sex && <span className="capitalize">{patient.sex}</span>}
                    {patient.blood_type && (
                      <Badge variant="secondary" className="font-mono text-xs">
                        Blood {patient.blood_type}
                      </Badge>
                    )}
                    <span>TZ: {patient.timezone}</span>
                  </div>
                </div>
              </div>

              {isAdmin && (
                <PatientFormDialog
                  mode="edit"
                  patient={patient}
                  trigger={
                    <Button variant="outline" size="sm" className="w-full sm:w-auto">
                      <Pencil className="mr-1.5 h-3.5 w-3.5" />
                      Edit Patient
                    </Button>
                  }
                />
              )}
            </div>

            {patient.allergies && (
              <div className="mt-4 flex items-start gap-2.5 rounded-md border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-800 dark:text-rose-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <span className="font-semibold">Allergies:</span> {patient.allergies}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full min-w-0 space-y-4 sm:space-y-5">
        <div className="sm:hidden">
          <Select value={activeTab} onValueChange={setActiveTab}>
            <SelectTrigger className="w-full bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="overview">Overview</SelectItem>
              <SelectItem value="medications">Medications ({orders.length})</SelectItem>
              <SelectItem value="mar">MAR ({administrations.length})</SelectItem>
              <SelectItem value="inventory">Inventory ({inventory.length})</SelectItem>
              <SelectItem value="prices">Best Prices ({pharmacies.length})</SelectItem>
              <SelectItem value="vitals">Vitals ({vitals.length})</SelectItem>
              <SelectItem value="notes">Care Notes ({careNotes.length})</SelectItem>
              <SelectItem value="documents">Documents ({documents.length})</SelectItem>
              <SelectItem value="team">Care Team ({memberships.length})</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="hidden w-full overflow-x-auto pb-1 sm:block">
          <TabsList className="inline-flex h-auto w-max min-w-full justify-start gap-1 bg-muted/60 p-1">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="medications" className="gap-1.5">
              <Pill className="h-3.5 w-3.5" />
              Medications ({orders.length})
            </TabsTrigger>
            <TabsTrigger value="mar" className="gap-1.5">
              <ClipboardList className="h-3.5 w-3.5" />
              MAR ({administrations.length})
            </TabsTrigger>
            <TabsTrigger value="inventory" className="gap-1.5">
              <Package className="h-3.5 w-3.5" />
              Inventory ({inventory.length})
            </TabsTrigger>
            <TabsTrigger value="prices" className="gap-1.5">
              <Store className="h-3.5 w-3.5" />
              Best Prices ({pharmacies.length})
            </TabsTrigger>
            <TabsTrigger value="vitals" className="gap-1.5">
              <Activity className="h-3.5 w-3.5" />
              Vitals ({vitals.length})
            </TabsTrigger>
            <TabsTrigger value="notes" className="gap-1.5">
              <FileText className="h-3.5 w-3.5" />
              Care Notes ({careNotes.length})
            </TabsTrigger>
            <TabsTrigger value="documents" className="gap-1.5">
              <FolderOpen className="h-3.5 w-3.5" />
              Documents ({documents.length})
            </TabsTrigger>
            <TabsTrigger value="team" className="gap-1.5">
              <Users className="h-3.5 w-3.5" />
              Care Team ({memberships.length})
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Active Medications
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{activeMeds.length}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {schedules.filter((s) => s.is_active).length} active dosing schedules
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Low Stock Items
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{lowStockCount}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Out of {inventory.length} tracked supplies
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Latest Vital
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-bold">
                  {latestVital
                    ? latestVital.vital_type === "blood_pressure"
                      ? `${latestVital.systolic}/${latestVital.diastolic} ${latestVital.unit}`
                      : `${formatNumber(latestVital.numeric_value)} ${latestVital.unit}`
                    : "—"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {latestVital
                    ? `${VITAL_TYPE_META[latestVital.vital_type].label} • ${formatDateTime(latestVital.measured_at)}`
                    : "No vitals logged"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Care Team
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">
                  {memberships.filter((m) => m.status === "active").length}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Active members</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Medical History</CardTitle>
                <CardDescription>Recorded clinical background and diagnoses</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {patient.medical_history || "No medical history recorded yet."}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Contact & Emergency Info</CardTitle>
                <CardDescription>Patient details and emergency contact</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <span className="text-muted-foreground">Phone</span>
                  <span className="font-medium">{patient.contact_number || "—"}</span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="text-muted-foreground">Address</span>
                  <span className="text-right font-medium">{patient.address || "—"}</span>
                </div>
                <div className="border-t pt-3">
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Phone className="h-3.5 w-3.5" />
                    Emergency Contact
                  </p>
                  <p className="font-medium">
                    {patient.emergency_contact_name || "Not specified"}
                  </p>
                  {patient.emergency_contact_number && (
                    <p className="text-muted-foreground">{patient.emergency_contact_number}</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="medications">
          <MedicationsTab
            patientId={patient.id}
            userId={currentUserId}
            role={currentRole}
            orders={orders}
            schedules={schedules}
            statusHistory={statusHistory}
            catalog={catalog}
          />
        </TabsContent>

        <TabsContent value="mar">
          <MarTab
            patientId={patient.id}
            userId={currentUserId}
            role={currentRole}
            orders={orders}
            schedules={schedules}
            administrations={administrations}
            profileMap={profileMap}
          />
        </TabsContent>

        <TabsContent value="inventory">
          <InventoryTab
            patientId={patient.id}
            role={currentRole}
            items={inventory}
            movements={movements}
            catalog={catalog}
            profileMap={profileMap}
          />
        </TabsContent>

        <TabsContent value="prices">
          <PharmacyPricesTab
            patientId={patient.id}
            userId={currentUserId}
            role={currentRole}
            orders={orders}
            pharmacies={pharmacies}
            prices={pharmacyPrices}
          />
        </TabsContent>

        <TabsContent value="vitals">
          <VitalsTab
            patientId={patient.id}
            userId={currentUserId}
            role={currentRole}
            vitals={vitals}
            profileMap={profileMap}
          />
        </TabsContent>

        <TabsContent value="notes">
          <CareNotesTab
            patientId={patient.id}
            userId={currentUserId}
            role={currentRole}
            notes={careNotes}
            noteImageUrls={noteImageUrls}
            profileMap={profileMap}
          />
        </TabsContent>

        <TabsContent value="documents">
          <DocumentsTab
            patientId={patient.id}
            userId={currentUserId}
            role={currentRole}
            documents={documents}
            profileMap={profileMap}
          />
        </TabsContent>

        <TabsContent value="team">
          <TeamTab
            patientId={patient.id}
            currentUserId={currentUserId}
            currentRole={currentRole}
            memberships={memberships}
            auditLogs={auditLogs}
            profileMap={profileMap}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
