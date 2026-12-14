import { AuthCard } from "@/components/auth/auth-card";
import { AuthStatusMessage } from "@/components/auth/auth-status-message";
import { RecoverPasswordForm } from "@/components/auth/recover-password-form";

export default async function RecoverPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  return (
    <AuthCard
      title="Recuperar senha"
      description="Receba um link seguro para definir uma nova senha."
      footerText="Lembrou sua senha?"
      footerLabel="Entrar"
      footerHref="/login"
    >
      {reason === "link" && (
        <AuthStatusMessage
          ok={false}
          message="Não foi possível usar esse link. Solicite um novo link de recuperação."
        />
      )}
      {reason === "unavailable" && (
        <AuthStatusMessage
          ok={false}
          warning
          message="A recuperação está temporariamente indisponível. Tente abrir o link do e-mail novamente em instantes."
        />
      )}
      <RecoverPasswordForm />
    </AuthCard>
  );
}
