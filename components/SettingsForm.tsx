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
};

export function SettingsForm() {
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        timezone: settings.timezone,
        scheduleWeekday: settings.scheduleWeekday,
        scheduleHour: settings.scheduleHour,
        scheduleMinute: settings.scheduleMinute,
        scheduleEnabled: Boolean(settings.scheduleEnabled),
      }),
    });
    setMessage(res.ok ? "Schedule saved." : "Could not save schedule.");
  }

  return (
    <div className="mt-6 space-y-10 max-w-lg">
      <section>
        <h2 className="text-lg font-medium">Competitors</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {competitors.map((c) => (
            <li key={c.id} className="rounded border border-border px-3 py-2">
              <div className="font-medium">{c.name}</div>
              <div className="text-xs text-muted break-all">{c.homepageUrl}</div>
              <div className="text-xs text-muted break-all">{c.pricingUrl}</div>
            </li>
          ))}
        </ul>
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
            <input
              className="w-full rounded border border-border bg-transparent px-2 py-1"
              value={settings.timezone}
              onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
            />
            <MotionRow
              label="Hour"
              value={settings.scheduleHour}
              onChange={(v) => setSettings({ ...settings, scheduleHour: v })}
            />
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

function MotionRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center gap-2">
      {label}
      <input
        type="number"
        className="w-20 rounded border border-border bg-transparent px-2 py-1"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}