import { cn } from "@/lib/utils";

export function AuthStatusMessage({
  ok,
  message,
  warning,
}: {
  ok: boolean;
  message?: string;
  warning?: boolean;
}) {
  if (!message) {
    return null;
  }

  return (
    <p
      role={ok ? "status" : "alert"}
      className={cn(
        "rounded-sm border px-3 py-2 text-sm",
        ok
          ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          : warning
            ? "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200"
            : "border-destructive/25 bg-destructive/10 text-destructive",
      )}
    >
      {message}
    </p>
  );
}
