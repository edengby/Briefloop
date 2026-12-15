"use client";

import { useCallback, useEffect, useState } from "react";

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
  nextScheduledRunAt?: string;
};

export function SettingsForm() {
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", homepageUrl: "", pricingUrl: "" });
  const [editId, setEditId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [cRes, sRes] = await Promise.all([
      fetch("/api/competitors"),
      fetch("/api/settings"),
    ]);
    if (cRes.ok) setCompetitors(((await cRes.json()) as { competitors: Competitor[] }).competitors);
    if (sRes.ok)
      setSettings(((await sRes.json()) as { settings: Settings }).settings);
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
      await load();
    }
  }

  async function removeCompetitor(id: string) {
    if (!confirm("Remove this competitor from future runs?")) return;
    const res = await fetch(`/api/competitors/${id}`, {
      method: "DELETE",
      headers: { Origin: window.location.origin },
    });
    setMessage(res.ok ? "Competitor removed." : "Remove failed.");
    await load();
  }

  function startEdit(c: Competitor) {
    setEditId(c.id);
    setForm({ name: c.name, homepageUrl: c.homepageUrl, pricingUrl: c.pricingUrl });
  }

  return (
    <div className="mt-6 space-y-10 max-w-lg">
      <section>
        <h2 className="text-lg font-medium">Competitors</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {competitors.map((c) => (
            <li key={c.id} className="rounded border border-border px-3 py-2">
              <div className="flex justify-between gap-2">
                <div className="font-medium">{c.name}</div>
                <div className="flex gap-2 text-xs">
                  <button type="button" className="text-accent" onClick={() => startEdit(c)}>
                    Edit
                  </button>
                  <button type="button" className="text-red-400" onClick={() => removeCompetitor(c.id)}>
                    Remove
                  </button>
                </div>
              </div>
              <div className="text-xs text-muted break-all">{c.homepageUrl}</div>
              <div className="text-xs text-muted break-all">{c.pricingUrl}</div>
            </li>
          ))}
        </ul>
        <div className="mt-4 space-y-2 text-sm">
          <input
            className="w-full rounded border border-border bg-transparent px-2 py-1"
            placeholder="Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            className="w-full rounded border border-border bg-transparent px-2 py-1"
            placeholder="Homepage URL"
            value={form.homepageUrl}
            onChange={(e) => setForm({ ...form, homepageUrl: e.target.value })}
          />
          <input
            className="w-full rounded border border-border bg-transparent px-2 py-1"
            placeholder="Pricing URL"
            value={form.pricingUrl}
            onChange={(e) => setForm({ ...form, pricingUrl: e.target.value })}
          />
          <button
            type="button"
            onClick={saveCompetitor}
            className="rounded bg-accent px-3 py-2 text-white text-sm"
          >
            {editId ? "Update competitor" : "Add competitor"}
          </button>
        </div>
      </section>
      <section>
        <h2 className="text-lg font-medium">Schedule</h2>
        {settings ? (
          <div className="mt-3 space-y-3 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(settings.scheduleEnabled)}
                onChange={(e) =>
                  setSettings({ ...settings, scheduleEnabled: e.target.checked ? 1 : 0 })
                }
              />
              Enabled (default Mon 07:00 Asia/Jerusalem)
            </label>
            {settings.nextScheduledRunAt ? (
              <p className="text-xs text-muted">
                Next scheduled run (computed): {settings.nextScheduledRunAt}
              </p>
            ) : null}
            <input
              className="w-full rounded border border-border bg-transparent px-2 py-1"
              value={settings.timezone}
              onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
            />
            <label className="flex items-center gap-2">
              Hour
              <input
                type="number"
                className="w-20 rounded border border-border bg-transparent px-2 py-1"
                value={settings.scheduleHour}
                onChange={(e) =>
                  setSettings({ ...settings, scheduleHour: Number(e.target.value) })
                }
              />
            </label>
            <button
              type="button"
              onClick={saveSchedule}
              className="rounded bg-accent px-3 py-2 text-white text-sm"
            >
              Save schedule
            </button>
          </div>
        ) : null}
        {message ? <p className="mt-2 text-xs text-muted">{message}</p> : null}
      </section>
    </div>
  );
}