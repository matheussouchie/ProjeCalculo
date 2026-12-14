import { isAuthError, isAuthSessionMissingError } from "@supabase/supabase-js";

export type AuthFailureKind =
  | "credentials"
  | "rateLimit"
  | "unavailable"
  | "network"
  | "timeout"
  | "sessionExpired"
  | "emailUnconfirmed"
  | "weakPassword"
  | "unknown";

export type AuthTransportFailure = {
  status?: number;
  kind?: "network" | "timeout";
  retryAfterMs?: number;
};

const expiredSessionCodes = new Set([
  "session_expired",
  "session_not_found",
  "refresh_token_not_found",
  "refresh_token_already_used",
  "bad_jwt",
  "user_not_found",
]);

const messages: Record<AuthFailureKind, string> = {
  credentials: "E-mail ou senha inválidos.",
  rateLimit: "Muitas tentativas de acesso. Aguarde alguns instantes e tente novamente.",
  unavailable:
    "Serviço de autenticação temporariamente indisponível. Tente novamente em instantes.",
  network:
    "Não foi possível estabelecer comunicação com o servidor. Verifique sua conexão e tente novamente.",
  timeout: "O servidor demorou para responder. Tente novamente.",
  sessionExpired: "Sua sessão expirou. Realize o login novamente.",
  emailUnconfirmed: "Confirme seu e-mail antes de acessar a plataforma.",
  weakPassword: "Escolha uma senha mais forte e tente novamente.",
  unknown: "Não foi possível concluir a autenticação. Tente novamente.",
};

export function classifyAuthFailure(error: unknown, transport?: AuthTransportFailure) {
  const code = isAuthError(error) ? error.code : undefined;
  const status = transport?.kind
    ? undefined
    : (transport?.status ?? (isAuthError(error) ? error.status : undefined));
  let kind: AuthFailureKind = "unknown";

  if (transport?.kind) {
    kind = transport.kind;
  } else if (
    status === 429 ||
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit" ||
    code === "over_sms_send_rate_limit"
  ) {
    kind = "rateLimit";
  } else if (status === 408) {
    kind = "timeout";
  } else if (status !== undefined && status >= 500 && status <= 599) {
    kind = "unavailable";
  } else if (code === "invalid_credentials") {
    kind = "credentials";
  } else if (code === "email_not_confirmed") {
    kind = "emailUnconfirmed";
  } else if (code === "weak_password") {
    kind = "weakPassword";
  } else if (
    isAuthSessionMissingError(error) ||
    (code && expiredSessionCodes.has(code))
  ) {
    kind = "sessionExpired";
  }

  return {
    kind,
    status,
    code,
    retryAfterMs: transport?.retryAfterMs,
    message: messages[kind],
  };
}

export function isTransientAuthFailure(kind?: AuthFailureKind) {
  return (
    kind === "unavailable" ||
    kind === "network" ||
    kind === "timeout" ||
    kind === "rateLimit"
  );
}

export function parseRetryAfter(value: string | null, now = Date.now()) {
  if (!value) return undefined;
  const milliseconds = /^\d+$/.test(value)
    ? Number(value) * 1000
    : Date.parse(value) - now;
  return Number.isSafeInteger(milliseconds) ? Math.max(0, milliseconds) : undefined;
}
