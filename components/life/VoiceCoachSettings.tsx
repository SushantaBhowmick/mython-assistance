"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { preloadSpeechVoices } from "@/lib/life/voice-client";

export type VoicePrefs = {
  coachAutoSpeak: boolean;
  coachVoiceInput: boolean;
  coachSpeechLang: string;
  coachSpeechRate: number;
};

export function VoiceCoachSettings({
  onChange,
}: {
  onChange?: (prefs: VoicePrefs) => void;
}) {
  const [prefs, setPrefs] = useState<VoicePrefs>({
    coachAutoSpeak: true,
    coachVoiceInput: true,
    coachSpeechLang: "en-IN",
    coachSpeechRate: 1,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    preloadSpeechVoices();
    void (async () => {
      const res = await fetch("/api/life/preferences");
      if (res.ok) {
        const data = await res.json();
        const p = data.preferences;
        const next = {
          coachAutoSpeak: p.coachAutoSpeak ?? true,
          coachVoiceInput: p.coachVoiceInput ?? true,
          coachSpeechLang: p.coachSpeechLang ?? "en-IN",
          coachSpeechRate: p.coachSpeechRate ?? 1,
        };
        setPrefs(next);
        onChange?.(next);
      }
      setLoading(false);
    })();
  }, [onChange]);

  function update<K extends keyof VoicePrefs>(key: K, value: VoicePrefs[K]) {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value };
      onChange?.(next);
      return next;
    });
  }

  async function save() {
    const res = await fetch("/api/life/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(prefs),
    });
    if (res.ok) toast.success("Voice settings saved");
    else toast.error("Could not save");
  }

  return (
    <section className="space-y-4 rounded-xl border p-4">
      <h2 className="font-medium">Voice coach (Phase 2)</h2>
      <p className="text-sm text-muted-foreground">
        Mic uses your browser (Chrome/Edge). Replies can be read aloud — no extra API key.
      </p>
      <Toggle label="Voice input (mic)" checked={prefs.coachVoiceInput} onChange={(v) => update("coachVoiceInput", v)} disabled={loading} />
      <Toggle label="Read replies aloud" checked={prefs.coachAutoSpeak} onChange={(v) => update("coachAutoSpeak", v)} disabled={loading} />
      <div>
        <Label htmlFor="coach-lang">Speech language</Label>
        <select
          id="coach-lang"
          className="mt-1 w-full rounded-md border bg-background px-2 py-2 text-sm"
          value={prefs.coachSpeechLang}
          disabled={loading}
          onChange={(e) => update("coachSpeechLang", e.target.value)}
        >
          <option value="en-IN">English (India)</option>
          <option value="en-US">English (US)</option>
          <option value="hi-IN">Hindi (India)</option>
        </select>
      </div>
      <Button type="button" variant="secondary" onClick={() => void save()} disabled={loading}>
        Save voice settings
      </Button>
    </section>
  );
}

function Toggle({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </div>
  );
}