"use client";

import { BriefingSidebar } from "@/components/BriefingSidebar";

export function WorkspaceShell({
  children,
  activeBriefingId,
}: {
  children: React.ReactNode;
  activeBriefingId?: string;
}) {
  return (
    <div className="flex h-screen max-h-screen overflow-hidden">
      <BriefingSidebar activeId={activeBriefingId} />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">{children}</main>
    </div>
  );
}