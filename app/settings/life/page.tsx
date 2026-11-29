"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { LifeOsGuide } from "@/components/life/LifeOsGuide";
import { LifeScheduleEditor } from "@/components/life/LifeScheduleEditor";
import { VoiceCoachSettings } from "@/components/life/VoiceCoachSettings";
import { WorkspaceSwitcher } from "@/components/life/WorkspaceSwitcher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export default function LifeSettingsPage() {
  const [prefs, setPrefs] = useState({
    manualCity: "",
    weatherEnabled: false,
    aqiEnabled: false,
    newsTopics: ["technology", "markets", "cricket"] as string[],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/life/preferences");
      if (res.ok) {
        const data = await res.json();
        const p = data.preferences;
        setPrefs({
          manualCity: p.manualCity ?? "",
          weatherEnabled: p.weatherEnabled,
          aqiEnabled: p.aqiEnabled,
          newsTopics: p.newsTopics ?? ["technology"],
        });
      }
      setLoading(false);
    })();
  }, []);

  async function save() {
    const res = await fetch("/api/life/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(prefs),
    });
    if (res.ok) toast.success("Preferences saved");
    else toast.error("Save failed");
  }

  async function syncCalendar() {
    const res = await fetch("/api/life/calendar/sync", { method: "POST" });
    const data = await res.json();
    if (res.ok) toast.success(`Synced ${data.synced} calendar events`);
    else toast.error(data.error ?? "Sync failed");
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border bg-card/60 p-6">
        <h1 className="text-2xl font-semibold">Life OS settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Schedule, workspaces, weather, and news. Nothing here is hardcoded.
        </p>
      </div>

      <LifeOsGuide />

      <section className="rounded-2xl border p-6">
        <h2 className="font-medium">Workspaces</h2>
        <div className="mt-4">
          <WorkspaceSwitcher />
        </div>
      </section>

      <section className="rounded-2xl border p-6">
        <h2 className="font-medium">Schedule profile</h2>
        <div className="mt-4">
          <LifeScheduleEditor />
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border p-6">
        <h2 className="font-medium">Context & news</h2>
        <div>
          <Label>City (for weather/AQI)</Label>
          <Input
            value={prefs.manualCity}
            onChange={(e) => setPrefs((p) => ({ ...p, manualCity: e.target.value }))}
            placeholder="e.g. Bengaluru"
            disabled={loading}
          />
        </div>
        <ToggleRow
          label="Weather on dashboard"
          checked={prefs.weatherEnabled}
          onChange={(v: boolean) => setPrefs((p) => ({ ...p, weatherEnabled: v }))}
        />
        <ToggleRow
          label="AQI on dashboard"
          checked={prefs.aqiEnabled}
          onChange={(v: boolean) => setPrefs((p) => ({ ...p, aqiEnabled: v }))}
        />
        <div>
          <Label>News topics (comma-separated)</Label>
          <Input
            value={prefs.newsTopics.join(", ")}
            onChange={(e) =>
              setPrefs((p) => ({
                ...p,
                newsTopics: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
              }))
            }
          />
        </div>
        <Button type="button" onClick={() => void save()} disabled={loading}>
          Save preferences
        </Button>
      </section>

      <VoiceCoachSettings />

      <section className="rounded-2xl border p-6">
        <h2 className="font-medium">Google Calendar</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pull busy blocks for conflict detection. Connect under Integrations first.
        </p>
        <Button type="button" className="mt-4" variant="secondary" onClick={() => void syncCalendar()}>
          Sync calendar now
        </Button>
      </section>
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}