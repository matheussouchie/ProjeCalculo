import { redirect } from "next/navigation";

import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";
import { AuthStatusMessage } from "@/components/auth/auth-status-message";
import { getSupabaseRenderContext } from "@/lib/supabase/server";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const [{ user }, { reason }] = await Promise.all([
    getSupabaseRenderContext(),
    searchParams,
  ]);

  if (user) {
    redirect("/dashboard");
  }

  return (
    <AuthCard
      title="Realize Seu Login"
      description="Acesse seu espaço para acompanhar prazos, produtividade e calcular novos projetos."
      footerText="Ainda não possui conta?"
      footerLabel="Criar Cadastro"
      footerHref="/signup"
    >
      {reason === "expired" && (
        <AuthStatusMessage
          ok={false}
          warning
          message="Sua sessão expirou. Realize o login novamente."
        />
      )}
      {reason === "link" && (
        <AuthStatusMessage
          ok={false}
          message="Não foi possível usar esse link. Abra novamente o link enviado para seu e-mail."
        />
      )}
      {reason === "unavailable" && (
        <AuthStatusMessage
          ok={false}
          warning
          message="A autenticação está temporariamente indisponível. Tente abrir o link do e-mail novamente em instantes."
        />
      )}
      <LoginForm />
    </AuthCard>
  );
}
