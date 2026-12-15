import { NextResponse, type NextRequest } from "next/server";

import { isTransientAuthFailure } from "@/lib/supabase/auth-errors";
import { runAuthOperation } from "@/lib/supabase/auth-operation";
import { createSupabaseServerContext } from "@/lib/supabase/server";

function redirectWithinSite(location: string) {
  // Keep the browser's host so the destination can read the new session cookie.
  return new NextResponse(null, { status: 307, headers: { Location: location } });
}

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
    return redirectWithinSite(failureDestination);
  }

  const result = await runAuthOperation("exchange_code", context, (auth) =>
    auth.exchangeCodeForSession(code),
  );
  if (isTransientAuthFailure(result.failure?.failureKind)) {
    return redirectWithinSite(
      isRecovery ? "/recover-password?reason=unavailable" : "/login?reason=unavailable",
    );
  }
  return redirectWithinSite(result.failure ? failureDestination : destination);
}
