import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { EmptyWorkspace } from "@/components/EmptyWorkspace";
import { getLatestPresentationId } from "@/src/lib/presentations-query";

export default function HomePage() {
  const latest = getLatestPresentationId();
  if (latest) {
    redirect(`/briefings/${latest}`);
  }
  return (
    <WorkspaceShell>
      <EmptyWorkspace />
    </WorkspaceShell>
  );
}