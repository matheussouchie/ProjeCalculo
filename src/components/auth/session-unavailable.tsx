"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function SessionUnavailable() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>Serviço temporariamente indisponível</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p role="alert">
            Não foi possível validar sua sessão agora. Tente novamente em instantes.
          </p>
          <Button onClick={() => window.location.reload()}>Tentar novamente</Button>
        </CardContent>
      </Card>
    </main>
  );
}
