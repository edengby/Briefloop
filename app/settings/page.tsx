import { AppShell } from "@/components/AppShell";
import { SettingsForm } from "@/components/SettingsForm";

export default function SettingsPage() {
  return (
    <AppShell>
      <h1 className="text-2xl font-semibold">Settings</h1>
      <p className="mt-2 text-sm text-muted">Competitors and weekly schedule.</p>
      <SettingsForm />
    </AppShell>
  );
}