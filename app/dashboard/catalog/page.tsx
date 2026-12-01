import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { CatalogManager } from "@/components/catalog/catalog-manager";
import { Skeleton } from "@/components/ui/skeleton";

async function CatalogLoader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [catalogRes, staffRes] = await Promise.all([
    supabase
      .from("medication_catalog")
      .select("*")
      .order("generic_name", { ascending: true }),
    user
      ? supabase
          .from("patient_memberships")
          .select("id")
          .eq("user_id", user.id)
          .eq("status", "active")
          .in("role", ["owner", "admin", "caregiver"])
          .limit(1)
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <CatalogManager
      items={catalogRes.data ?? []}
      canAdd={(staffRes.data?.length ?? 0) > 0}
    />
  );
}

export default function CatalogPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <CatalogLoader />
    </Suspense>
  );
}
