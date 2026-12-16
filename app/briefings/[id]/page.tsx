import { WorkspaceShell } from "@/components/WorkspaceShell";
import { BriefingViewer } from "@/components/BriefingViewer";

export default async function BriefingViewerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <WorkspaceShell activeBriefingId={id}>
      <BriefingViewer presentationId={id} />
    </WorkspaceShell>
  );
}