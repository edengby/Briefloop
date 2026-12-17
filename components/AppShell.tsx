import Link from "next/link";
import { BRIEFLOOP_CONFIG } from "@/src/config";

type AppShellProps = {
  children: React.ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-screen">
      <aside className="w-56 shrink-0 border-r border-border bg-card px-4 py-6">
        <div className="mb-2 text-sm font-semibold tracking-tight">
          {BRIEFLOOP_CONFIG.productName}
        </div>
        <p className="mb-6 text-xs leading-relaxed text-muted">{BRIEFLOOP_CONFIG.tagline}</p>
        <nav className="flex flex-col gap-1 text-sm text-muted">
          <span className="rounded-md bg-white/5 px-2 py-1.5 text-foreground">
            Briefings
          </span>
          <Link
            href="/settings"
            className="rounded-md px-2 py-1.5 hover:bg-white/5 hover:text-foreground"
          >
            Settings
          </Link>
        </nav>
        <p className="mt-8 text-xs leading-relaxed text-muted">
          Competitor briefings and evidence viewer.
        </p>
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}