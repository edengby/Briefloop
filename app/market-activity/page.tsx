import { WorkspaceShell } from "@/components/WorkspaceShell";
import { MarketActivityView } from "@/components/MarketActivityView";

export default function MarketActivityPage() {
  return (
    <WorkspaceShell>
      <div className="flex-1 overflow-y-auto p-6">
        <h1 className="text-lg font-semibold">Market activity</h1>
        <p className="mt-1 text-sm text-muted">
          Verified pricing changes and promotions from twice-daily monitoring.
        </p>
        <MarketActivityView />
      </div>
    </WorkspaceShell>
  );
}