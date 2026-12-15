import { AppShell } from "@/components/AppShell";

export default function SettingsPage() {
  return (
    <AppShell>
      <h1 className="text-2xl font-semibold">Settings</h1>
      <p className="mt-2 text-sm text-muted">
        Competitors, schedule, and timezone configuration ship in later
        milestones.
      </p>
    </AppShell>
  );
}