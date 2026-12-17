"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { formatBriefingDate } from "@/lib/utils";
import { useDisplayTimeZone } from "@/lib/use-display-timezone";

type Competitor = {
  id: string;
  name: string;
  homepageUrl: string;
  pricingUrl: string;
};

type Settings = {
  timezone: string;
  scheduleWeekday: number;
  scheduleHour: number;
  scheduleMinute: number;
  scheduleEnabled: number;
  monitoringEnabled?: number;
  monitoringHour1?: number;
  monitoringMinute1?: number;
  monitoringHour2?: number;
  monitoringMinute2?: number;
  lastMonitoringRunAt?: string | null;
  nextMonitoringRunAt?: string;
  nextScheduledRunAt?: string;
};

type LoadState = "loading" | "ready" | "error";

export function SettingsForm() {
  const displayTimeZone = useDisplayTimeZone();
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", homepageUrl: "", pricingUrl: "" });
  const [editId, setEditId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadState("loading");
    setLoadError(null);
    const [cRes, sRes] = await Promise.all([
      fetch("/api/competitors"),
      fetch("/api/settings"),
    ]);
    if (!cRes.ok || !sRes.ok) {
      setLoadState("error");
      setLoadError(
        !cRes.ok
          ? `Could not load competitors (${cRes.status})`
          : `Could not load schedule (${sRes.status})`,
      );
      return;
    }
    setCompetitors(((await cRes.json()) as { competitors: Competitor[] }).competitors);
    setSettings(((await sRes.json()) as { settings: Settings }).settings);
    setLoadState("ready");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveSchedule() {
    if (!settings) return;
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Origin: window.location.origin },
      body: JSON.stringify({
        timezone: settings.timezone,
        scheduleWeekday: settings.scheduleWeekday,
        scheduleHour: settings.scheduleHour,
        scheduleMinute: settings.scheduleMinute,
        scheduleEnabled: Boolean(settings.scheduleEnabled),
        monitoringEnabled: Boolean(settings.monitoringEnabled ?? 1),
        monitoringHour1: settings.monitoringHour1 ?? 7,
        monitoringMinute1: settings.monitoringMinute1 ?? 0,
        monitoringHour2: settings.monitoringHour2 ?? 19,
        monitoringMinute2: settings.monitoringMinute2 ?? 0,
      }),
    });
    setMessage(res.ok ? "Schedule saved." : "Could not save schedule.");
    await load();
  }

  async function saveCompetitor() {
    const url = editId ? `/api/competitors/${editId}` : "/api/competitors";
    const res = await fetch(url, {
      method: editId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json", Origin: window.location.origin },
      body: JSON.stringify(form),
    });
    const body = (await res.json()) as { error?: string };
    setMessage(res.ok ? "Competitor saved." : body.error ?? "Save failed.");
    if (res.ok) {
      setForm({ name: "", homepageUrl: "", pricingUrl: "" });
      setEditId(null);
      setDialogOpen(false);
      await load();
    }
  }

  async function removeCompetitor() {
    if (!removeId) return;
    const res = await fetch(`/api/competitors/${removeId}`, {
      method: "DELETE",
      headers: { Origin: window.location.origin },
    });
    setRemoveId(null);
    setMessage(res.ok ? "Competitor removed." : "Remove failed.");
    await load();
  }

  if (loadState === "loading") {
    return (
      <SettingsShell>
        <p className="text-sm text-muted" role="status">
          Loading settings…
        </p>
      </SettingsShell>
    );
  }

  if (loadState === "error") {
    return (
      <SettingsShell>
        <p className="text-sm text-destructive" role="alert">
          {loadError ?? "Settings could not be loaded."}
        </p>
        <Button variant="secondary" className="mt-4" onClick={() => void load()}>
          Retry
        </Button>
      </SettingsShell>
    );
  }

  return (
    <div className="mt-8 max-w-2xl space-y-10" data-testid="settings-ready">
      <section>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Competitors</h2>
          <Button variant="secondary" onClick={openAdd}>
            <Plus className="h-4 w-4" />
            Add competitor
          </Button>
        </div>
        {competitors.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No active competitors configured.</p>
        ) : (
          <ul className="mt-4 space-y-2 text-sm">
            {competitors.map((c) => (
              <li
                key={c.id}
                className="flex items-start justify-between gap-3 rounded-md border border-border bg-surface px-3 py-3"
              >
                <div className="min-w-0">
                  <div className="font-medium">{c.name}</div>
                  <div className="text-xs text-muted-foreground break-all">{c.homepageUrl}</div>
                  <div className="text-xs text-muted-foreground break-all">{c.pricingUrl}</div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    className="rounded p-2 text-muted hover:bg-surface-hover"
                    aria-label={`Edit ${c.name}`}
                    onClick={() => openEdit(c)}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="rounded p-2 text-destructive hover:bg-destructive/10"
                    aria-label={`Remove ${c.name}`}
                    onClick={() => setRemoveId(c.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-base font-semibold">Pricing monitoring</h2>
        {settings ? (
          <div className="mt-4 space-y-3 text-sm rounded-md border border-border bg-surface p-4">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                data-testid="settings-monitoring-enabled"
                checked={Boolean(settings.monitoringEnabled ?? 1)}
                onChange={(e) =>
                  setSettings({ ...settings, monitoringEnabled: e.target.checked ? 1 : 0 })
                }
              />
              Twice-daily pricing monitoring
            </label>
            <p className="text-xs text-muted-foreground">Timezone: {settings.timezone}</p>
            {settings.lastMonitoringRunAt ? (
              <p className="text-xs text-muted-foreground">
                Last run:{" "}
                {formatBriefingDate(settings.lastMonitoringRunAt, displayTimeZone)}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Last run: none yet</p>
            )}
            {settings.nextMonitoringRunAt ? (
              <p className="text-xs text-muted-foreground">
                Next run:{" "}
                {formatBriefingDate(settings.nextMonitoringRunAt, displayTimeZone)}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-4">
              <label className="text-xs text-muted-foreground">
                Morning hour
                <input
                  type="number"
                  min={0}
                  max={23}
                  className="ml-2 w-16 rounded-md border border-border bg-background px-2 py-1"
                  value={settings.monitoringHour1 ?? 7}
                  onChange={(e) =>
                    setSettings({ ...settings, monitoringHour1: Number(e.target.value) })
                  }
                />
              </label>
              <label className="text-xs text-muted-foreground">
                Evening hour
                <input
                  type="number"
                  min={0}
                  max={23}
                  className="ml-2 w-16 rounded-md border border-border bg-background px-2 py-1"
                  value={settings.monitoringHour2 ?? 19}
                  onChange={(e) =>
                    setSettings({ ...settings, monitoringHour2: Number(e.target.value) })
                  }
                />
              </label>
            </div>
          </div>
        ) : null}
      </section>

      <section>
        <h2 className="text-base font-semibold">Schedule</h2>
        {settings ? (
          <div className="mt-4 space-y-3 text-sm rounded-md border border-border bg-surface p-4">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                data-testid="settings-weekly-enabled"
                checked={Boolean(settings.scheduleEnabled)}
                onChange={(e) =>
                  setSettings({ ...settings, scheduleEnabled: e.target.checked ? 1 : 0 })
                }
              />
              Weekly briefing enabled
            </label>
            {settings.nextScheduledRunAt ? (
              <p className="text-xs text-muted-foreground">
                Next run:{" "}
                {formatBriefingDate(settings.nextScheduledRunAt, displayTimeZone)}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Next run: not scheduled</p>
            )}
            <label className="block text-xs text-muted-foreground">
              Timezone
              <input
                className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground"
                value={settings.timezone}
                onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
              />
            </label>
            <label className="flex items-center gap-2">
              Hour (24h)
              <input
                type="number"
                min={0}
                max={23}
                className="w-20 rounded-md border border-border bg-background px-2 py-1.5"
                value={settings.scheduleHour}
                onChange={(e) =>
                  setSettings({ ...settings, scheduleHour: Number(e.target.value) })
                }
              />
            </label>
            <Button variant="primary" onClick={saveSchedule}>
              Save schedule
            </Button>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">Schedule settings unavailable.</p>
        )}
      </section>

      {message ? <p className="text-xs text-muted-foreground">{message}</p> : null}

      <CompetitorDialog
        open={dialogOpen}
        editId={editId}
        form={form}
        setForm={setForm}
        onClose={() => setDialogOpen(false)}
        onSave={() => void saveCompetitor()}
      />

      <ConfirmDialog
        open={Boolean(removeId)}
        title="Remove competitor?"
        description="They will be excluded from future briefings."
        confirmLabel="Remove"
        variant="danger"
        onCancel={() => setRemoveId(null)}
        onConfirm={() => void removeCompetitor()}
      />
    </div>
  );

  function openAdd() {
    setEditId(null);
    setForm({ name: "", homepageUrl: "", pricingUrl: "" });
    setDialogOpen(true);
  }

  function openEdit(c: Competitor) {
    setEditId(c.id);
    setForm({ name: c.name, homepageUrl: c.homepageUrl, pricingUrl: c.pricingUrl });
    setDialogOpen(true);
  }
}

function SettingsShell({ children }: { children: ReactNode }) {
  return <div className="mt-8 max-w-2xl">{children}</div>;
}

function CompetitorDialog({
  open,
  editId,
  form,
  setForm,
  onClose,
  onSave,
}: {
  open: boolean;
  editId: string | null;
  form: { name: string; homepageUrl: string; pricingUrl: string };
  setForm: (f: typeof form) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-foreground/20"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-sm">
        <h3 className="font-semibold">{editId ? "Edit competitor" : "Add competitor"}</h3>
        <div className="mt-4 space-y-2 text-sm">
          <input
            className="w-full rounded-md border border-border bg-background px-2 py-1.5"
            placeholder="Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            className="w-full rounded-md border border-border bg-background px-2 py-1.5"
            placeholder="Homepage URL"
            value={form.homepageUrl}
            onChange={(e) => setForm({ ...form, homepageUrl: e.target.value })}
          />
          <input
            className="w-full rounded-md border border-border bg-background px-2 py-1.5"
            placeholder="Pricing URL"
            value={form.pricingUrl}
            onChange={(e) => setForm({ ...form, pricingUrl: e.target.value })}
          />
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={onSave}>{editId ? "Save" : "Add competitor"}</Button>
        </div>
      </div>
    </div>
  );
}

import type React from "react";