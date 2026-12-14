import "server-only";

import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { classifyAuthFailure, isTransientAuthFailure } from "./auth-errors";
import { createAuthTransport } from "./auth-transport";

export function createSupabaseRequestClient(
  cookieMethods: Required<CookieMethodsServer>,
) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  const transport = createAuthTransport(supabaseUrl);
  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    global: { fetch: transport.fetch },
    cookies: {
      getAll: cookieMethods.getAll,
      setAll(cookiesToSet) {
        const { kind } = classifyAuthFailure(undefined, transport.getFailure());
        // Some gateway statuses are treated as permanent by Auth JS during refresh.
        if (isTransientAuthFailure(kind)) return;

        // Keep the existing browser-session lifetime and honor actual cookie deletions.
        return cookieMethods.setAll(
          cookiesToSet.map(({ name, value, options }) => ({
            name,
            value,
            options:
              options?.maxAge === 0
                ? options
                : { ...options, expires: undefined, maxAge: undefined },
          })),
        );
      },
    },
  });

  return { supabase, getFailure: transport.getFailure };
}
