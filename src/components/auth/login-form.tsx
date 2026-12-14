"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

import { signInAction, type AuthActionState } from "@/app/actions/auth";
import { AuthStatusMessage } from "@/components/auth/auth-status-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isTransientAuthFailure } from "@/lib/supabase/auth-errors";

const initialState: AuthActionState = { ok: false };

export function LoginForm() {
  const submitting = useRef(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cooldown, setCooldown] = useState(false);
  const [state, formAction, isPending] = useActionState(
    async (previous: AuthActionState, data: FormData): Promise<AuthActionState> => {
      try {
        return await signInAction(previous, data);
      } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        return {
          ok: false,
          failureKind: "network",
          message:
            "Não foi possível estabelecer comunicação com o servidor. Verifique sua conexão e tente novamente.",
        };
      } finally {
        submitting.current = false;
      }
    },
    initialState,
  );
  const warning = isTransientAuthFailure(state.failureKind);

  useEffect(() => {
    if (!state.retryAfterMs) return;
    const until = Date.now() + state.retryAfterMs;
    let timer: ReturnType<typeof setTimeout>;
    function wait() {
      const remaining = until - Date.now();
      setCooldown(remaining > 0);
      if (remaining > 0) timer = setTimeout(wait, Math.min(remaining, 60_000));
    }
    // Update the disabled state after React finishes processing the action result.
    timer = setTimeout(wait, 0);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (submitting.current || isPending || cooldown) {
          event.preventDefault();
          return;
        }
        submitting.current = true;
      }}
      aria-busy={isPending}
      className="space-y-4"
    >
      <div className="space-y-2">
        <Label htmlFor="email">E-mail</Label>
        <Input
          id="email"
          name="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          type="email"
          autoComplete="email"
          placeholder="Seu e-mail"
          required
        />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="password">Senha</Label>
          <Link
            href="/recover-password"
            className="text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Esqueci minha senha
          </Link>
        </div>
        <Input
          id="password"
          name="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          type="password"
          autoComplete="current-password"
          placeholder="Sua senha"
          required
        />
      </div>
      <AuthStatusMessage
        ok={state.ok}
        message={isPending ? undefined : state.message}
        warning={warning}
      />
      <Button type="submit" className="w-full" disabled={isPending || cooldown}>
        {isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        {isPending ? "Entrando…" : warning ? "Tentar novamente" : "Entrar"}
      </Button>
    </form>
  );
}
