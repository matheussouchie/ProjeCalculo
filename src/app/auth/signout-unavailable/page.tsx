import { signOutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function SignOutUnavailablePage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>Não foi possível sair da conta</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p role="alert">
            O encerramento da sessão falhou. Tente novamente em instantes.
          </p>
          <form action={signOutAction}>
            <Button type="submit">Tentar sair novamente</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
