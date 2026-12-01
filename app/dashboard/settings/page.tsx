import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";
import { Skeleton } from "@/components/ui/skeleton";

async function SettingsLoader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <ProfileSettingsForm
      userId={user.id}
      email={user.email ?? ""}
      initialProfile={{
        full_name: profile?.full_name ?? "New User",
        phone: profile?.phone ?? null,
        avatar_url: profile?.avatar_url ?? null,
      }}
    />
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 max-w-2xl" />}>
      <SettingsLoader />
    </Suspense>
  );
}
