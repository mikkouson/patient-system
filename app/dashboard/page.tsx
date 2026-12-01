import Link from "next/link";
import { Suspense } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  Pill,
  Plus,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  ADMINISTRATION_STATUS_LABELS,
  calculateAge,
  formatDateTime,
  formatNumber,
  formatPatientName,
  getAdministrationStatusBadgeClass,
  getInitials,
} from "@/lib/clinical";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { PatientFormDialog } from "@/components/patients/patient-form-dialog";

async function DashboardOverviewContent() {
  const supabase = await createClient();

  const [
    patientsRes,
    activeOrdersRes,
    inventoryRes,
    recentAdminsRes,
    recentVitalsRes,
  ] = await Promise.all([
    supabase
      .from("patients")
      .select("id, first_name, middle_name, last_name, birth_date, sex, blood_type, allergies")
      .order("created_at", { ascending: false }),
    supabase
      .from("medication_orders")
      .select("id, patient_id, medication_name, status")
      .eq("status", "active"),
    supabase
      .from("inventory_items")
      .select("id, patient_id, medication_name, current_stock, minimum_stock, unit, expiration_date"),
    supabase
      .from("medication_administrations")
      .select("id, patient_id, medication_order_id, scheduled_for, status, actual_dose, dose_unit, recorded_at, medication_orders(medication_name)")
      .order("recorded_at", { ascending: false })
      .limit(8),
    supabase
      .from("vital_signs")
      .select("id")
      .gte("measured_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
  ]);

  const patients = patientsRes.data ?? [];
  const activeOrders = activeOrdersRes.data ?? [];
  const inventory = inventoryRes.data ?? [];
  const recentAdmins = recentAdminsRes.data ?? [];
  const recentVitalsCount = recentVitalsRes.data?.length ?? 0;

  const lowStockItems = inventory.filter(
    (item) => Number(item.current_stock) <= Number(item.minimum_stock)
  );

  const patientNameMap = new Map(patients.map((p) => [p.id, formatPatientName(p)]));
  const activeOrdersByPatient = new Map<string, number>();
  for (const order of activeOrders) {
    activeOrdersByPatient.set(
      order.patient_id,
      (activeOrdersByPatient.get(order.patient_id) ?? 0) + 1
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Care Overview</h1>
          <p className="text-sm text-muted-foreground">
            Monitor your patients, active prescriptions, inventory alerts, and MAR activity.
          </p>
        </div>
        <PatientFormDialog
          mode="create"
          trigger={
            <Button>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Patient
            </Button>
          }
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Patients
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{patients.length}</div>
            <p className="mt-1 text-xs text-muted-foreground">Active patient charts</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Medications
            </CardTitle>
            <Pill className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeOrders.length}</div>
            <p className="mt-1 text-xs text-muted-foreground">Prescriptions currently active</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Low Stock Alerts
            </CardTitle>
            <AlertTriangle
              className={`h-4 w-4 ${lowStockItems.length > 0 ? "text-amber-500" : "text-muted-foreground"}`}
            />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{lowStockItems.length}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Items at or below minimum stock
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Vitals (7 Days)
            </CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{recentVitalsCount}</div>
            <p className="mt-1 text-xs text-muted-foreground">Measurements logged this week</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Patients</CardTitle>
              <CardDescription>Open a patient chart to manage medications and care</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard/patients">
                View all
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {patients.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center">
                <Users className="h-8 w-8 text-muted-foreground/60" />
                <h3 className="mt-3 text-sm font-medium">No patients yet</h3>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  Create your first patient profile to start tracking prescriptions, schedules, vitals, and inventory.
                </p>
                <div className="mt-4">
                  <PatientFormDialog
                    mode="create"
                    trigger={
                      <Button size="sm">
                        <Plus className="mr-1.5 h-4 w-4" />
                        Add Patient
                      </Button>
                    }
                  />
                </div>
              </div>
            ) : (
              <div className="divide-y">
                {patients.slice(0, 6).map((patient) => {
                  const fullName = formatPatientName(patient);
                  const age = calculateAge(patient.birth_date);
                  const activeCount = activeOrdersByPatient.get(patient.id) ?? 0;

                  return (
                    <Link
                      key={patient.id}
                      href={`/dashboard/patients/${patient.id}`}
                      className="flex items-center justify-between gap-4 py-3 transition-colors hover:bg-muted/40 -mx-2 px-2 rounded-md"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                            {getInitials(fullName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{fullName}</p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            {age !== null && <span>{age} yrs</span>}
                            {patient.sex && <span className="capitalize">{patient.sex}</span>}
                            {patient.blood_type && (
                              <Badge variant="outline" className="h-5 px-1.5 text-[11px]">
                                {patient.blood_type}
                              </Badge>
                            )}
                            {patient.allergies && (
                              <Badge
                                variant="outline"
                                className="h-5 border-rose-500/30 bg-rose-500/10 px-1.5 text-[11px] text-rose-700 dark:text-rose-400"
                              >
                                Allergies
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge variant="secondary" className="text-xs">
                          {activeCount} active {activeCount === 1 ? "med" : "meds"}
                        </Badge>
                        <ArrowRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Low Stock Alerts</CardTitle>
            <CardDescription>Medications needing restock soon</CardDescription>
          </CardHeader>
          <CardContent>
            {lowStockItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-10 text-center">
                <ClipboardCheck className="h-7 w-7 text-emerald-600/70" />
                <p className="mt-2 text-sm font-medium">Stock levels look good</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  No inventory items are below their minimum threshold.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {lowStockItems.slice(0, 6).map((item) => (
                  <Link
                    key={item.id}
                    href={`/dashboard/patients/${item.patient_id}?tab=inventory`}
                    className="block rounded-md border p-3 transition-colors hover:bg-muted/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{item.medication_name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {patientNameMap.get(item.patient_id) ?? "Patient"}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className="shrink-0 border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                      >
                        {formatNumber(item.current_stock)} {item.unit}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      Min threshold: {formatNumber(item.minimum_stock)} {item.unit}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent MAR Activity</CardTitle>
          <CardDescription>Latest medication administrations across your patients</CardDescription>
        </CardHeader>
        <CardContent>
          {recentAdmins.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No medication administrations logged yet.
            </p>
          ) : (
            <div className="divide-y">
              {recentAdmins.map((entry) => {
                const orderInfo = entry.medication_orders as { medication_name: string } | null;
                return (
                  <div
                    key={entry.id}
                    className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/dashboard/patients/${entry.patient_id}?tab=mar`}
                          className="truncate text-sm font-medium hover:underline"
                        >
                          {orderInfo?.medication_name ?? "Medication"}
                        </Link>
                        <Badge
                          variant="outline"
                          className={getAdministrationStatusBadgeClass(entry.status)}
                        >
                          {ADMINISTRATION_STATUS_LABELS[entry.status]}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {patientNameMap.get(entry.patient_id) ?? "Patient"}
                        {entry.actual_dose
                          ? ` • ${formatNumber(entry.actual_dose)} ${entry.dose_unit ?? ""}`
                          : ""}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDateTime(entry.scheduled_for)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-10 w-64" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
      <Skeleton className="h-72 w-full" />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <DashboardOverviewContent />
    </Suspense>
  );
}
