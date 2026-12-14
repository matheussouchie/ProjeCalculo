"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function ResourceUnavailable({
  resource = "os dados desta página",
}: {
  resource?: string;
}) {
  return (
    <Card className="max-w-lg">
      <CardContent className="space-y-4 pt-6">
        <p role="alert">
          {`Não foi possível carregar ${resource}. Tente novamente em instantes.`}
        </p>
        <Button onClick={() => window.location.reload()}>Tentar novamente</Button>
      </CardContent>
    </Card>
  );
}
