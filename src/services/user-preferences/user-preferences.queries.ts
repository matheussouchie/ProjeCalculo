import "server-only";

import { requireSupabaseRenderContext } from "@/lib/supabase/server";

export type ThemePreference = "light" | "dark";

export async function getCurrentUserThemePreference(): Promise<ThemePreference> {
  const { supabase, user } = await requireSupabaseRenderContext();

  const { data } = await supabase
    .from("user_preferences")
    .select("theme")
    .eq("user_id", user.id)
    .maybeSingle();

  return data?.theme ?? "light";
}
