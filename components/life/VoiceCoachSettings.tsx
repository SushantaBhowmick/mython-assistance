"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  COACH_MIC_AUTO_SEND_SILENCE_MS,
  COACH_SPEECH_VOICE_STYLES,
  COACH_VOICE_STYLE_LABELS,
  normalizeCoachSpeechVoiceStyle,
  type CoachMicMode,
  type CoachSpeechVoiceStyle,
} from "@/lib/life/coach-voice-types";
import { preloadSpeechVoices, speakCoachReply } from "@/lib/life/voice-client";

export type VoicePrefs = {
  coachAutoSpeak: boolean;
  coachVoiceInput: boolean;
  coachSpeechLang: string;
  coachSpeechRate: number;
  coachMicMode: CoachMicMode;
  coachSpeechVoiceStyle: CoachSpeechVoiceStyle;
};

const MIC_MODE_OPTIONS: { value: CoachMicMode; label: string; hint: string }[] = [
  {
    value: "auto_send",
    label: "Tap to talk (default)",
    hint: `Sends automatically after ${COACH_MIC_AUTO_SEND_SILENCE_MS / 1000}s of silence`,
  },
  {
    value: "compose_send",
    label: "Type in chat box first",
    hint: "Mic fills the box — you press Send",
  },
  {
    value: "hold_to_talk",
    label: "Press and hold",
    hint: "Hold while speaking; release to send",
  },
];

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
    coachMicMode: "auto_send",
    coachSpeechVoiceStyle: "default",
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    preloadSpeechVoices();
    void (async () => {
      const res = await fetch("/api/life/preferences");
      if (res.ok) {
        const data = await res.json();
        const p = data.preferences;
        const next: VoicePrefs = {
          coachAutoSpeak: p.coachAutoSpeak ?? true,
          coachVoiceInput: p.coachVoiceInput ?? true,
          coachSpeechLang: p.coachSpeechLang ?? "en-IN",
          coachSpeechRate: p.coachSpeechRate ?? 1,
          coachMicMode: (p.coachMicMode as CoachMicMode) ?? "auto_send",
          coachSpeechVoiceStyle: normalizeCoachSpeechVoiceStyle(p.coachSpeechVoiceStyle),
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
      <h2 className="font-medium">Voice coach</h2>
      <p className="text-sm text-muted-foreground">
        Mic uses Chrome/Edge speech. Pick how the mic behaves and how replies sound.
      </p>
      <Toggle
        label="Voice input (mic)"
        checked={prefs.coachVoiceInput}
        onChange={(v) => update("coachVoiceInput", v)}
        disabled={loading}
      />
      <Toggle
        label="Read replies aloud"
        checked={prefs.coachAutoSpeak}
        onChange={(v) => update("coachAutoSpeak", v)}
        disabled={loading}
      />
      <div>
        <Label htmlFor="coach-mic-mode">Mic mode</Label>
        <select
          id="coach-mic-mode"
          className="mt-1 w-full rounded-md border bg-background px-2 py-2 text-sm"
          value={prefs.coachMicMode}
          disabled={loading}
          onChange={(e) => update("coachMicMode", e.target.value as CoachMicMode)}
        >
          {MIC_MODE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-muted-foreground">
          {MIC_MODE_OPTIONS.find((m) => m.value === prefs.coachMicMode)?.hint}
        </p>
      </div>
      <div>
        <Label htmlFor="coach-voice-style">Reply voice</Label>
        <select
          id="coach-voice-style"
          className="mt-1 w-full rounded-md border bg-background px-2 py-2 text-sm"
          value={prefs.coachSpeechVoiceStyle}
          disabled={loading}
          onChange={(e) =>
            update("coachSpeechVoiceStyle", e.target.value as CoachSpeechVoiceStyle)
          }
        >
          {COACH_SPEECH_VOICE_STYLES.map((id) => (
            <option key={id} value={id}>
              {COACH_VOICE_STYLE_LABELS[id]}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-muted-foreground">
          Uses voices built into your browser/OS — exact names vary by device.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-2"
          disabled={loading}
          onClick={() =>
            speakCoachReply("Hello. I'm your study coach. Let's practice together.", {
              autoSpeak: true,
              lang: prefs.coachSpeechLang,
              rate: prefs.coachSpeechRate,
              voiceStyle: prefs.coachSpeechVoiceStyle,
            })
          }
        >
          Preview reply voice
        </Button>
      </div>
      <div>
        <Label htmlFor="coach-lang">Speech language</Label>
        <select
          id="coach-lang"
          className="mt-1 w-full rounded-md border bg-background px-2 py-2 text-sm"
          value={prefs.coachSpeechLang}
          disabled={loading}
          onChange={(e) => update("coachSpeechLang", e.target.value)}
        >
          <option value="en-IN">English (India) — Hinglish OK</option>
          <option value="en-US">English (US)</option>
          <option value="hi-IN">Hindi (India)</option>
          <option value="bn-IN">Bengali (India)</option>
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