import { WorkspaceShell } from "@/components/WorkspaceShell";
import { SettingsForm } from "@/components/SettingsForm";

export default function SettingsPage() {
  return (
    <WorkspaceShell>
      <div className="flex-1 overflow-y-auto p-6">
        <h1 className="text-lg font-semibold">Settings</h1>
        <p className="mt-1 text-sm text-muted">Competitors and weekly schedule.</p>
        <SettingsForm />
      </div>
    </WorkspaceShell>
  );
}