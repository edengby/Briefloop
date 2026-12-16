import { cn } from "@/lib/utils";

/** Original Briefloop mark: stacked slides + orange cycle dot (not Base44 sun). */
export function BriefloopSymbol({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn("h-8 w-8 shrink-0", className)}
      aria-hidden
    >
      <rect x="4" y="6" width="18" height="13" rx="2" fill="#252525" />
      <rect x="7" y="9" width="12" height="2" rx="0.5" fill="#EDEAE5" />
      <rect x="7" y="12.5" width="9" height="1.5" rx="0.5" fill="#EDEAE5" opacity="0.85" />
      <rect x="10" y="11" width="16" height="12" rx="2" fill="#FFFFFF" stroke="#DDD8D0" strokeWidth="1" />
      <rect x="13" y="14" width="10" height="1.5" rx="0.5" fill="#696560" />
      <rect x="13" y="17" width="7" height="1.5" rx="0.5" fill="#696560" opacity="0.7" />
      <circle cx="24" cy="8" r="3.5" fill="#F47B32" />
    </svg>
  );
}

export function BriefloopWordmark({
  size = "sidebar",
  className,
}: {
  size?: "sidebar" | "login";
  className?: string;
}) {
  const wordSize = size === "login" ? "text-[1.35rem]" : "text-[22px]";
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <BriefloopSymbol className={size === "login" ? "h-9 w-9" : undefined} />
      <div>
        <p className={cn(wordSize, "font-semibold tracking-tight text-foreground lowercase")}>
          briefloop
        </p>
        {size === "sidebar" ? (
          <p className="text-[11px] text-muted-foreground">Brightloop workspace</p>
        ) : null}
      </div>
    </div>
  );
}