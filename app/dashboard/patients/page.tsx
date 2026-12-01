import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { PatientsDirectory } from "@/components/patients/patients-directory";
import { Skeleton } from "@/components/ui/skeleton";
import type { MembershipRole } from "@/lib/clinical";

async function PatientsDirectoryLoader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [patientsRes, membershipsRes, ordersRes] = await Promise.all([
    supabase.from("patients").select("*").order("last_name", { ascending: true }),
    user
      ? supabase
          .from("patient_memberships")
          .select("patient_id, role")
          .eq("user_id", user.id)
          .eq("status", "active")
      : Promise.resolve({ data: [] }),
    supabase
      .from("medication_orders")
      .select("patient_id")
      .eq("status", "active"),
  ]);

  const roleMap = new Map<string, MembershipRole>();
  for (const m of membershipsRes.data ?? []) {
    roleMap.set(m.patient_id, m.role);
  }

  const orderCountMap = new Map<string, number>();
  for (const o of ordersRes.data ?? []) {
    orderCountMap.set(o.patient_id, (orderCountMap.get(o.patient_id) ?? 0) + 1);
  }

  const items = (patientsRes.data ?? []).map((patient) => ({
    patient,
    role: roleMap.get(patient.id) ?? null,
    activeMedCount: orderCountMap.get(patient.id) ?? 0,
  }));

  return <PatientsDirectory items={items} />;
}

export default function PatientsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-10 w-56" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        </div>
      }
    >
      <PatientsDirectoryLoader />
    </Suspense>
  );
}
