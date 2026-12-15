import { parseRetryAfter, type AuthTransportFailure } from "./auth-errors";

const AUTH_TIMEOUT_MS = 8_000;

function readProviderCode(value: unknown) {
  return typeof value === "string" && /^[a-z_]{1,64}$/.test(value) ? value : undefined;
}

function sanitizeErrorBody(body: string) {
  let code: string | undefined;
  let legacyCode: string | undefined;
  try {
    const payload = JSON.parse(body);
    code = readProviderCode(payload?.code);
    legacyCode = readProviderCode(payload?.error_code);
  } catch {
    // A proxy can return HTML or an empty body for an Auth request.
  }
  return { msg: "Auth request rejected", code, error_code: legacyCode };
}

export function createAuthTransport(
  supabaseUrl: string,
  fetcher: typeof fetch = fetch,
  timeoutMs = AUTH_TIMEOUT_MS,
) {
  const authUrl = new URL(supabaseUrl.replace(/\/$/, "") + "/auth/v1/");
  let failure: AuthTransportFailure | undefined;

  const fetchWithTimeout: typeof fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin !== authUrl.origin || !url.pathname.startsWith(authUrl.pathname)) {
      return fetcher(input, init);
    }

    const timeout = AbortSignal.timeout(timeoutMs);
    const sourceSignal =
      init?.signal ?? (input instanceof Request ? input.signal : null);
    const signal = sourceSignal ? AbortSignal.any([sourceSignal, timeout]) : timeout;
    failure = undefined;

    try {
      const response = await fetcher(input, { ...init, signal, cache: "no-store" });
      if (!response.ok) {
        // Keep the real status even when Auth JS cannot parse a gateway's HTML response.
        failure = {
          status: response.status,
          retryAfterMs: parseRetryAfter(response.headers.get("retry-after")),
        };
        const body = await response.text();
        const headers = new Headers();
        const apiVersion = response.headers.get("x-supabase-api-version");
        if (apiVersion) headers.set("x-supabase-api-version", apiVersion);
        return Response.json(sanitizeErrorBody(body), {
          status: response.status,
          headers,
        });
      }
      if (!response.body) return response;
      const headers = new Headers(response.headers);
      // Fetch has already decoded compression. Keep the buffered response internally consistent.
      headers.delete("content-encoding");
      headers.delete("content-length");
      return new Response(await response.arrayBuffer(), {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    } catch {
      failure = { kind: timeout.aborted ? "timeout" : "network" };
      // Give the SDK a safe response without printing the raw transport exception.
      return Response.json({ msg: "Auth request interrupted" }, { status: 500 });
    }
  };

  return { fetch: fetchWithTimeout, getFailure: () => failure };
}
