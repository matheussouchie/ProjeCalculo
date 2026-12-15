import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { classifyAuthFailure } from "./auth-errors";
import { createSupabaseRequestClient } from "./request-client";

export async function createSupabaseServerContext() {
  const cookieStore = await cookies();
  return createSupabaseRequestClient({
    getAll: () => cookieStore.getAll(),
    setAll(cookiesToSet) {
      try {
        cookiesToSet.forEach(({ name, value, options }) =>
          cookieStore.set(name, value, options),
        );
      } catch {
        // Server Components are read-only. The proxy persists refreshes for page requests.
      }
    },
  });
}

export async function createSupabaseServerClient() {
  return (await createSupabaseServerContext())?.supabase ?? null;
}

export const getSupabaseRenderContext = cache(async () => {
  const context = await createSupabaseServerContext();
  if (!context) return { supabase: null, user: null, error: null, failure: undefined };

  const {
    data: { user },
    error,
  } = await context.supabase.auth.getUser();
  return { supabase: context.supabase, user, error, failure: context.getFailure() };
});

export async function requireSupabaseRenderContext() {
  const { supabase, user, error, failure } = await getSupabaseRenderContext();
  if (error) {
    if (classifyAuthFailure(error, failure).kind === "sessionExpired") {
      redirect("/login?reason=expired");
    }
    throw new Error("Falha ao verificar a sessão.");
  }
  if (!supabase || !user) redirect("/login");
  return { supabase, user };
}
