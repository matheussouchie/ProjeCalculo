import { redirect } from "next/navigation";

import { AppShell } from "@/components/app/app-shell";
import { classifyAuthFailure } from "@/lib/supabase/auth-errors";
import { getSupabaseRenderContext } from "@/lib/supabase/server";
import { SessionUnavailable } from "@/components/auth/session-unavailable";
import { getPublicAvatarUrl } from "@/services/profile/avatar.service";
import { getCurrentUserThemePreference } from "@/services/user-preferences/user-preferences.queries";
import type { AppUser } from "@/types/auth";

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { supabase, user, error, failure } = await getSupabaseRenderContext();
  if (error) {
    const authFailure = classifyAuthFailure(error, failure);
    if (authFailure.kind === "sessionExpired") redirect("/login?reason=expired");
    return <SessionUnavailable />;
  }
  if (!supabase || !user?.email) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("name,email,avatar_path")
    .eq("id", user.id)
    .maybeSingle();
  const metadataName = String(user.user_metadata?.name ?? "").trim();
  const fallbackName = metadataName || user.email.split("@")[0];

  const appUser: AppUser = {
    id: user.id,
    name: profile?.name ?? fallbackName,
    email: profile?.email ?? user.email,
    avatarUrl: getPublicAvatarUrl(supabase, profile?.avatar_path),
  };
  const themePreference = await getCurrentUserThemePreference();

  return (
    <AppShell user={appUser} themePreference={themePreference}>
      {children}
    </AppShell>
  );
}
