import { cn } from "@/lib/utils";

const styles: Record<string, string> = {
  completed: "bg-success/10 text-success",
  partial: "bg-warning/10 text-warning",
  failed: "bg-destructive/10 text-destructive",
  running: "border border-accent/40 text-foreground",
  queued: "bg-surface-hover text-muted",
};

export function StatusBadge({ status }: { status: string }) {
  const key = status.toLowerCase();
  const label =
    key === "completed"
      ? "Completed"
      : key === "partial"
        ? "Partial"
        : key === "failed"
          ? "Failed"
          : key === "running"
            ? "Running"
            : key === "queued"
              ? "Queued"
              : status;
  return (
    <span
      className={cn(
        "inline-flex rounded px-1.5 py-0.5 text-[11px] font-medium",
        styles[key] ?? "bg-surface-hover text-muted",
      )}
    >
      {label}
    </span>
  );
}