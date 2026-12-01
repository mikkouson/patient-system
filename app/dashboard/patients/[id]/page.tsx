import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PatientChart } from "@/components/patients/patient-chart";
import { Skeleton } from "@/components/ui/skeleton";

async function PatientChartLoader({
  paramsPromise,
  searchParamsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
  searchParamsPromise: Promise<{ tab?: string }>;
}) {
  const [{ id }, searchParams, supabase] = await Promise.all([
    paramsPromise,
    searchParamsPromise,
    createClient(),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: patient } = await supabase
    .from("patients")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!patient) {
    notFound();
  }

  const [
    ordersRes,
    schedulesRes,
    statusHistoryRes,
    adminsRes,
    inventoryRes,
    movementsRes,
    pharmaciesRes,
    pharmacyPricesRes,
    vitalsRes,
    notesRes,
    docsRes,
    membershipsRes,
    auditRes,
    catalogRes,
  ] = await Promise.all([
    supabase
      .from("medication_orders")
      .select("*")
      .eq("patient_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("medication_schedules")
      .select("*")
      .eq("patient_id", id)
      .order("scheduled_time", { ascending: true }),
    supabase
      .from("medication_status_history")
      .select("*")
      .eq("patient_id", id)
      .order("changed_at", { ascending: false }),
    supabase
      .from("medication_administrations")
      .select("*")
      .eq("patient_id", id)
      .order("scheduled_for", { ascending: false })
      .limit(100),
    supabase
      .from("inventory_items")
      .select("*")
      .eq("patient_id", id)
      .order("medication_name", { ascending: true }),
    supabase
      .from("stock_movements")
      .select("*")
      .eq("patient_id", id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("pharmacies")
      .select("*")
      .eq("patient_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("medication_pharmacy_prices")
      .select("*")
      .eq("patient_id", id),
    supabase
      .from("vital_signs")
      .select("*")
      .eq("patient_id", id)
      .order("measured_at", { ascending: false })
      .limit(100),
    supabase
      .from("care_notes")
      .select("*")
      .eq("patient_id", id)
      .order("recorded_at", { ascending: false }),
    supabase
      .from("medical_documents")
      .select("*")
      .eq("patient_id", id)
      .order("uploaded_at", { ascending: false }),
    supabase
      .from("patient_memberships")
      .select("*")
      .eq("patient_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("audit_logs")
      .select("*")
      .eq("patient_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("medication_catalog")
      .select("*")
      .order("generic_name", { ascending: true }),
  ]);

  const memberships = membershipsRes.data ?? [];
  const currentMembership = memberships.find(
    (m) => m.user_id === user.id && m.status === "active"
  );

  const profileIds = new Set<string>();
  for (const m of memberships) profileIds.add(m.user_id);
  for (const a of adminsRes.data ?? []) {
    if (a.administered_by) profileIds.add(a.administered_by);
    if (a.recorded_by) profileIds.add(a.recorded_by);
  }
  for (const mv of movementsRes.data ?? []) {
    if (mv.performed_by) profileIds.add(mv.performed_by);
  }
  for (const v of vitalsRes.data ?? []) {
    if (v.recorded_by) profileIds.add(v.recorded_by);
  }
  for (const n of notesRes.data ?? []) {
    if (n.recorded_by) profileIds.add(n.recorded_by);
  }
  for (const d of docsRes.data ?? []) {
    if (d.uploaded_by) profileIds.add(d.uploaded_by);
  }
  for (const l of auditRes.data ?? []) {
    if (l.performed_by) profileIds.add(l.performed_by);
  }

  const profileMap: Record<string, string> = {};
  if (profileIds.size > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", Array.from(profileIds));

    for (const p of profiles ?? []) {
      profileMap[p.id] = p.full_name;
    }
  }

  const noteAttachmentPaths = (notesRes.data ?? [])
    .map((n) => n.attachment_path)
    .filter((p): p is string => Boolean(p));

  const noteImageUrls: Record<string, string> = {};
  if (noteAttachmentPaths.length > 0) {
    const { data: signed } = await supabase.storage
      .from("medical-documents")
      .createSignedUrls(noteAttachmentPaths, 3600);

    for (const entry of signed ?? []) {
      if (entry.path && entry.signedUrl) {
        noteImageUrls[entry.path] = entry.signedUrl;
      }
    }
  }

  return (
    <PatientChart
      patient={patient}
      currentUserId={user.id}
      currentRole={currentMembership?.role ?? null}
      initialTab={searchParams.tab}
      orders={ordersRes.data ?? []}
      schedules={schedulesRes.data ?? []}
      statusHistory={statusHistoryRes.data ?? []}
      administrations={adminsRes.data ?? []}
      inventory={inventoryRes.data ?? []}
      movements={movementsRes.data ?? []}
      pharmacies={pharmaciesRes.data ?? []}
      pharmacyPrices={pharmacyPricesRes.data ?? []}
      vitals={vitalsRes.data ?? []}
      careNotes={notesRes.data ?? []}
      noteImageUrls={noteImageUrls}
      documents={docsRes.data ?? []}
      memberships={memberships}
      auditLogs={auditRes.data ?? []}
      catalog={catalogRes.data ?? []}
      profileMap={profileMap}
    />
  );
}

export default function PatientDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      }
    >
      <PatientChartLoader paramsPromise={params} searchParamsPromise={searchParams} />
    </Suspense>
  );
}
