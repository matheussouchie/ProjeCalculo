import "server-only";

import { randomUUID } from "node:crypto";
import type { AuthError } from "@supabase/supabase-js";

import packageInfo from "../../../package.json";
import { classifyAuthFailure } from "./auth-errors";
import type { createSupabaseRequestClient } from "./request-client";

type Context = NonNullable<ReturnType<typeof createSupabaseRequestClient>>;

export async function runAuthOperation<T extends { error: AuthError | null }>(
  operation: string,
  context: Context,
  execute: (auth: Context["supabase"]["auth"]) => Promise<T>,
) {
  const start = performance.now();
  let response: T | undefined;
  let error: unknown;
  try {
    response = await execute(context.supabase.auth);
    error = response.error;
  } catch (caught) {
    error = caught;
  }

  const event = {
    event: "auth_operation",
    timestamp: new Date().toISOString(),
    operation,
    durationMs: Math.round(performance.now() - start),
    correlationId: randomUUID(),
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    version: packageInfo.version,
  };

  if (response && !error) {
    console.info({ ...event, outcome: "success" });
    return { response };
  }

  const failure = classifyAuthFailure(error, context.getFailure());
  const details = {
    ...event,
    outcome: "failure",
    category: failure.kind,
    status: failure.status,
    code:
      failure.code && /^[a-z_]{1,64}$/.test(failure.code) ? failure.code : undefined,
  };
  if (failure.kind === "unknown") console.error(details);
  else console.warn(details);

  return {
    code: failure.code,
    failure: {
      ok: false as const,
      message: failure.message,
      failureKind: failure.kind,
      retryAfterMs: failure.retryAfterMs,
    },
  };
}
