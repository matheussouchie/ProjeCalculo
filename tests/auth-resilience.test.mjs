import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { AuthApiError, AuthSessionMissingError } from "@supabase/supabase-js";

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return { url: "data:text/javascript,export{}", shortCircuit: true };
    }
    if (["./auth-errors", "./auth-transport"].includes(specifier)) {
      return nextResolve(specifier + ".ts", context);
    }
    return nextResolve(specifier, context);
  },
});
const { classifyAuthFailure, parseRetryAfter } =
  await import("../src/lib/supabase/auth-errors.ts");
const { createAuthTransport } = await import("../src/lib/supabase/auth-transport.ts");
const { createSupabaseRequestClient } =
  await import("../src/lib/supabase/request-client.ts");
hooks.deregister();

const origin = "https://auth-test.supabase.co";
const authUrl = origin + "/auth/v1/token?grant_type=password";
const providerError = (status, code) =>
  new AuthApiError("Provider response omitted", status, code);

test("classifies credential, confirmation and session errors by code", () => {
  assert.equal(
    classifyAuthFailure(providerError(400, "invalid_credentials")).kind,
    "credentials",
  );
  assert.equal(
    classifyAuthFailure(providerError(400, "email_not_confirmed")).kind,
    "emailUnconfirmed",
  );
  assert.equal(
    classifyAuthFailure(providerError(400, "refresh_token_not_found")).kind,
    "sessionExpired",
  );
  assert.equal(
    classifyAuthFailure(new AuthSessionMissingError()).kind,
    "sessionExpired",
  );
  assert.equal(classifyAuthFailure(providerError(400)).kind, "unknown");
  assert.equal(classifyAuthFailure(new Error("invalid_credentials")).kind, "unknown");
});

for (const status of [429, 500, 502, 503, 504, 526, 599]) {
  test(`classifies HTTP ${status} with a non-JSON gateway response`, async () => {
    const transport = createAuthTransport(
      origin,
      async () =>
        new Response("<html>gateway</html>", {
          status,
          headers: { "Retry-After": "3" },
        }),
    );
    await transport.fetch(authUrl);
    const failure = classifyAuthFailure(undefined, transport.getFailure());
    assert.equal(failure.status, status);
    assert.equal(failure.kind, status === 429 ? "rateLimit" : "unavailable");
    assert.equal(failure.retryAfterMs, 3000);
  });
}

test("parses Retry-After in seconds and HTTP-date form", () => {
  const now = Date.UTC(2026, 11, 14, 21);
  assert.equal(parseRetryAfter("5", now), 5000);
  assert.equal(parseRetryAfter(new Date(now + 5000).toUTCString(), now), 5000);
  assert.equal(parseRetryAfter(new Date(now - 5000).toUTCString(), now), 0);
  assert.equal(parseRetryAfter("invalid", now), undefined);
});

test("reports transport timeout and attempts password login only once", async () => {
  let attempts = 0;
  const transport = createAuthTransport(
    origin,
    async (_url, { signal }) => {
      attempts += 1;
      // Keep the timer active for AbortSignal.timeout, whose internal timer is unref'ed.
      const keepAlive = setTimeout(() => {}, 1000);
      return new Promise((_resolve, reject) => {
        signal.addEventListener(
          "abort",
          () => {
            clearTimeout(keepAlive);
            reject(signal.reason);
          },
          { once: true },
        );
      });
    },
    10,
  );
  await transport.fetch(authUrl);
  assert.equal(classifyAuthFailure(undefined, transport.getFailure()).kind, "timeout");
  assert.equal(attempts, 1);
});

test("reports a connection failure and clears it on successful recovery", async () => {
  let available = false;
  const transport = createAuthTransport(origin, async () => {
    if (!available) throw new TypeError("fetch failed");
    return Response.json({ ok: true });
  });
  await transport.fetch(authUrl);
  assert.equal(classifyAuthFailure(undefined, transport.getFailure()).kind, "network");
  available = true;
  assert.equal((await transport.fetch(authUrl)).status, 200);
  assert.equal(transport.getFailure(), undefined);
});

test("preserves SSR session cookies on a 526 refresh and replaces them on recovery", async (t) => {
  const cookieName = "sb-auth-test-auth-token";
  const expiredSession = {
    access_token: "previous-access",
    refresh_token: "previous-refresh",
    expires_at: Math.floor(Date.now() / 1000) - 60,
  };
  const existing =
    "base64-" + Buffer.from(JSON.stringify(expiredSession)).toString("base64url");
  const cookies = new Map([[cookieName, existing]]);
  const writes = [];
  const cookieMethods = {
    getAll: () => [...cookies].map(([name, value]) => ({ name, value })),
    setAll: (batch) => {
      for (const { name, value, options } of batch) {
        writes.push({ name, value, options });
        if (options?.maxAge === 0) cookies.delete(name);
        else cookies.set(name, value);
      }
    },
  };

  const savedUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const savedKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  process.env.NEXT_PUBLIC_SUPABASE_URL = origin;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "local-test-key";
  t.after(() => {
    if (savedUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = savedUrl;
    if (savedKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = savedKey;
  });

  let mode = "526";
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(new URL(url).searchParams.get("grant_type"), "refresh_token");
    if (mode === "526")
      return new Response("<html>TLS gateway</html>", { status: 526 });
    if (mode === "expired") {
      return Response.json({ error_code: "refresh_token_not_found" }, { status: 400 });
    }
    return Response.json({
      access_token: "refreshed-access",
      refresh_token: "refreshed-refresh",
      expires_in: 3600,
      token_type: "bearer",
      user: { id: "test-user" },
    });
  });

  const outage = createSupabaseRequestClient(cookieMethods);
  const failed = await outage.supabase.auth.getSession();
  assert.equal(classifyAuthFailure(failed.error, outage.getFailure()).status, 526);
  assert.equal(failed.data.session, null);
  assert.equal(writes.length, 0);
  assert.equal(cookies.get(cookieName), existing);

  mode = "recovered";
  const healthy = createSupabaseRequestClient(cookieMethods);
  const recovered = await healthy.supabase.auth.getSession();
  assert.equal(recovered.error, null);
  assert.equal(recovered.data.session.access_token, "refreshed-access");
  assert.notEqual(cookies.get(cookieName), existing);

  mode = "expired";
  cookies.set(cookieName, existing);
  const ended = createSupabaseRequestClient(cookieMethods);
  const expired = await ended.supabase.auth.getSession();
  assert.equal(
    classifyAuthFailure(expired.error, ended.getFailure()).kind,
    "sessionExpired",
  );
  assert.ok(
    writes.some((cookie) => cookie.name === cookieName && cookie.options.maxAge === 0),
  );
  assert.equal(cookies.has(cookieName), false);
});
