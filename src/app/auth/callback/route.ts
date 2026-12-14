import { NextResponse, type NextRequest } from "next/server";

import { isTransientAuthFailure } from "@/lib/supabase/auth-errors";
import { runAuthOperation } from "@/lib/supabase/auth-operation";
import { createSupabaseServerContext } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const isRecovery = searchParams.get("next") === "/reset-password";
  const destination = isRecovery ? "/reset-password" : "/dashboard";
  const failureDestination = isRecovery
    ? "/recover-password?reason=link"
    : "/login?reason=link";

  const context = code ? await createSupabaseServerContext() : null;
  if (!context || !code) {
    return NextResponse.redirect(new URL(failureDestination, request.url));
  }

  const result = await runAuthOperation("exchange_code", context, (auth) =>
    auth.exchangeCodeForSession(code),
  );
  const redirectUrl = new URL(
    result.failure ? failureDestination : destination,
    request.url,
  );
  if (isTransientAuthFailure(result.failure?.failureKind)) {
    redirectUrl.searchParams.set("reason", "unavailable");
  }
  return NextResponse.redirect(redirectUrl);
}
