"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { LogOut, MoreHorizontal, Plus, Settings } from "lucide-react";
import { BriefloopWordmark } from "@/components/BriefloopBrand";
import { BRIEFLOOP_CONFIG } from "@/src/config";
import { cn } from "@/lib/utils";
import {
  historyEntryPrimary,
  historyEntrySecondary,
  presentationListTitle,
} from "@/lib/presentation-display";
import { useDisplayTimeZone } from "@/lib/use-display-timezone";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { GenerationProgress } from "@/components/GenerationProgress";
import { applyPresentationsFetchResult } from "@/lib/refresh-presentations-list";
import { usePendingBriefingNavigation } from "@/lib/use-pending-briefing-navigation";

export type PresentationRow = {
  id: string;
  title: string;
  status: string;
  runId: string;
  createdAt: string;
  hasDeck: number | boolean;
  kind?: string;
  progress?: {
    stage?: string;
    status?: string;
    competitors?: { id: string; name: string; status: string }[];
  } | null;
};

export function BriefingSidebar({ activeId }: { activeId?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [items, setItems] = useState<PresentationRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PresentationRow | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const displayTimeZone = useDisplayTimeZone();
  const [stopping, setStopping] = useState(false);
  const {
    markPendingNavigation,
    clearPendingNavigation,
    tryNavigateToCompletedBriefing,
  } = usePendingBriefingNavigation();

  const refresh = useCallback(async () => {
    const res = await fetch("/api/presentations");
    const data = res.ok
      ? ((await res.json()) as {
          presentations: (PresentationRow & { progressJson?: string })[];
        })
      : null;
    if (data?.presentations) {
      tryNavigateToCompletedBriefing(data.presentations);
    }
    setItems((prev) => applyPresentationsFetchResult(res, data, prev).items);
    setError(res.ok ? null : applyPresentationsFetchResult(res, null, []).error);
    const inFlight = data?.presentations.find(
      (p) => p.status === "queued" || p.status === "running",
    );
    setActiveRunId(inFlight?.runId ?? null);
  }, [tryNavigateToCompletedBriefing]);

  useEffect(() => {
    void refresh();
    const t = setInterval(refresh, 3000);
    return () => clearInterval(t);
  }, [refresh]);

  const generating = items.some((p) => p.status === "queued" || p.status === "running");

  async function stopGeneration() {
    if (!activeRunId || stopping) return;
    setStopping(true);
    setError(null);
    try {
      const res = await fetch(`/api/runs/${activeRunId}/cancel`, {
        method: "POST",
        headers: { Origin: window.location.origin },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setError(body.error ?? "Could not stop generation");
      }
      clearPendingNavigation();
      await refresh();
    } finally {
      setStopping(false);
    }
  }

  async function generate() {
    if (busy || generating) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/presentations", {
      method: "POST",
      headers: { Origin: window.location.origin },
    });
    setBusy(false);
    if (!res.ok) {
      setError("Could not start generation");
      return;
    }
    const body = (await res.json()) as { runId: string };
    markPendingNavigation(body.runId);
    setActiveRunId(body.runId);
    await refresh();
  }

  async function signOut() {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { Origin: window.location.origin },
    });
    router.push("/login");
    router.refresh();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const r = await fetch(`/api/presentations/${deleteTarget.id}`, {
      method: "DELETE",
      headers: { Origin: window.location.origin },
    });
    setDeleteTarget(null);
    if (r.ok) {
      if (activeId === deleteTarget.id) router.push("/");
      await refresh();
    }
  }

  const inFlight = items.find((p) => p.runId === activeRunId && (p.status === "queued" || p.status === "running"));
  const settingsActive = pathname === "/settings";
  const marketActive = pathname === "/market-activity";

  return (
    <aside className="flex h-full w-[260px] shrink-0 flex-col border-r border-border bg-sidebar">
      <div className="border-b border-border px-4 py-4">
        <BriefloopWordmark size="sidebar" />
      </div>
      <div className="px-3 pt-3">
        <Button
          className="w-full"
          onClick={generate}
          disabled={busy || generating}
          aria-label="Generate briefing"
          title="Generate briefing"
        >
          <Plus className="h-4 w-4" />
          {generating ? "Generating…" : "New briefing"}
        </Button>
      </div>
      {generating ? (
        <div className="px-3 pt-3">
          <GenerationProgress
            runId={activeRunId}
            competitors={inFlight?.progress?.competitors ?? null}
            onStop={activeRunId ? stopGeneration : undefined}
            stopping={stopping}
          />
        </div>
      ) : null}
      {error ? <p className="px-4 pt-2 text-xs text-error">{error}</p> : null}
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        <p className="px-2 pb-2 text-xs font-semibold text-foreground">Briefings</p>
        <ul className="space-y-0.5">
          {items.map((p) => {
            const selected = activeId === p.id;
            const canOpen = Boolean(p.hasDeck);
            const href = canOpen ? `/briefings/${p.id}` : undefined;
            return (
              <li key={p.runId} className="relative">
                {href ? (
                  <Link
                    href={href}
                    className={cn(
                      "block rounded-md border-l-2 py-2 pr-8 pl-2 text-sm transition",
                      selected
                        ? "border-accent bg-surface-selected"
                        : "border-transparent hover:bg-surface-hover",
                    )}
                  >
                    <RowContent p={p} displayTimeZone={displayTimeZone} />
                  </Link>
                ) : (
                  <div
                    className={cn(
                      "rounded-md border-l-2 py-2 pr-8 pl-2 text-sm",
                      selected
                        ? "border-accent bg-surface-selected"
                        : "border-transparent opacity-80",
                    )}
                  >
                    <RowContent p={p} displayTimeZone={displayTimeZone} />
                  </div>
                )}
                {canOpen && p.kind === "manual" && p.status !== "queued" && p.status !== "running" ? (
                  <PresentationRowMenu
                    open={menuId === p.id}
                    onToggle={() => setMenuId(menuId === p.id ? null : p.id)}
                    onDelete={() => {
                      setMenuId(null);
                      setDeleteTarget(p);
                    }}
                    onDownload={() => {
                      window.location.href = `/api/presentations/${p.id}/download`;
                    }}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="border-t border-border p-3 space-y-1">
        <Link
          href="/market-activity"
          className={cn(
            "flex items-center gap-2 rounded-md px-2 py-2 text-sm",
            marketActive
              ? "border-l-2 border-accent bg-surface-selected font-medium"
              : "text-muted hover:bg-surface-hover hover:text-foreground",
          )}
        >
          Market activity
        </Link>
        <Link
          href="/settings"
          className={cn(
            "flex items-center gap-2 rounded-md px-2 py-2 text-sm",
            settingsActive
              ? "border-l-2 border-accent bg-surface-selected font-medium"
              : "text-muted hover:bg-surface-hover hover:text-foreground",
          )}
        >
          <Settings className="h-4 w-4" />
          Settings
        </Link>
        <button
          type="button"
          onClick={() => void signOut()}
          className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-muted hover:bg-surface-hover hover:text-foreground"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
        <p className="px-2 pt-1 text-[10px] text-muted">{BRIEFLOOP_CONFIG.workspaceName}</p>
      </div>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete briefing?"
        description="This manual briefing will be removed. Scheduled briefings cannot be deleted."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </aside>
  );
}

function RowContent({
  p,
  displayTimeZone,
}: {
  p: PresentationRow;
  displayTimeZone: string;
}) {
  const trigger = p.kind === "scheduled" ? "Weekly" : "Manual";
  const inFlight = !p.hasDeck && (p.status === "queued" || p.status === "running" || p.status === "failed");
  const primary = inFlight
    ? presentationListTitle({
        title: p.title,
        hasDeck: Boolean(p.hasDeck),
        status: p.status,
      })
    : historyEntryPrimary(p.kind ?? "manual");
  const secondary = historyEntrySecondary(p.createdAt, displayTimeZone);
  return (
    <>
      <div className="text-[13px] font-medium leading-snug">{primary}</div>
      <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">{secondary}</p>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        <StatusBadge status={p.status} />
        <span className="text-[10px] text-muted-foreground">{trigger}</span>
      </div>
    </>
  );
}

function PresentationRowMenu({
  open,
  onToggle,
  onDelete,
  onDownload,
}: {
  open: boolean;
  onToggle: () => void;
  onDelete: () => void;
  onDownload: () => void;
}) {
  return (
    <div className="absolute right-1 top-2">
      <button
        type="button"
        className="rounded p-1 text-muted hover:bg-sidebar"
        aria-label="Presentation actions"
        onClick={(e) => {
          e.preventDefault();
          onToggle();
        }}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open ? (
        <PresentationMenuPanel onDelete={onDelete} onDownload={onDownload} onClose={onToggle} />
      ) : null}
    </div>
  );
}

function PresentationMenuPanel({
  onDelete,
  onDownload,
  onClose,
}: {
  onDelete: () => void;
  onDownload: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      const t = e.target as HTMLElement;
      if (!t.closest("[data-menu-root]")) onClose();
    }
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, [onClose]);

  return (
    <PresentationMenuRoot>
      <button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-sidebar" onClick={onDownload}>
        Download PPTX
      </button>
      <button
        type="button"
        className="block w-full px-3 py-2 text-left text-sm text-error hover:bg-error/5"
        onClick={onDelete}
      >
        Delete
      </button>
    </PresentationMenuRoot>
  );
}

function PresentationMenuRoot({ children }: { children: ReactNode }) {
  return (
    <div
      data-menu-root
      className="absolute right-0 top-7 z-20 min-w-[140px] rounded-md border border-border bg-surface py-1 shadow-sm"
    >
      {children}
    </div>
  );
}