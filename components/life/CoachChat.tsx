"use client";

import { Loader2, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { CoachMessage } from "@/components/life/CoachMessage";
import {
  VoiceCoachSettings,
  type VoicePrefs,
} from "@/components/life/VoiceCoachSettings";
import { VoiceCoachButton } from "@/components/life/VoiceCoachButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { speakCoachReply, stopCoachSpeech } from "@/lib/life/voice-client";
import { cn } from "@/lib/utils";

type Message = { role: string; content: string };
type CoachMode = "plan" | "conversation" | "practice";

const MODES: { id: CoachMode; label: string; hint: string }[] = [
  { id: "plan", label: "Study plan", hint: "Structured blocks for tonight" },
  { id: "conversation", label: "Talk", hint: "Back-and-forth like with a friend" },
  { id: "practice", label: "Correct me", hint: "Explain something — coach fixes mistakes" },
];

const QUICK = [
  "What should I study in my evening block?",
  "Quiz me on closures — I'll answer out loud.",
  "I think Two Sum uses binary search because the array is sorted. Am I right?",
];

export function CoachChat() {
  const [savedSessionId, setSavedSessionId] = useState<string | undefined>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<CoachMode>("plan");
  const [voicePrefs, setVoicePrefs] = useState<VoicePrefs | null>(null);
  const [micListening, setMicListening] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => stopCoachSpeech(), []);

  function toHistory(msgs: Message[]) {
    return msgs.map((m) => ({
      role: m.role === "USER" ? "USER" : "ASSISTANT",
      content: m.content,
    })) as { role: "USER" | "ASSISTANT"; content: string }[];
  }

  async function send(text?: string, channel: "text" | "voice" = "text") {
    const message = (text ?? input).trim();
    if (!message) return;
    const prior = toHistory(messages);
    setInput("");
    setLoading(true);
    stopCoachSpeech();
    setMessages((m) => [...m, { role: "USER", content: message }]);
    try {
      const res = await fetch("/api/life/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          topic: "study",
          mode,
          channel,
          persist: false,
          history: prior,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessages((m) => [...m, { role: "ASSISTANT", content: data.reply }]);
      const toSpeak = data.speakText ?? data.reply;
      if (voicePrefs?.coachAutoSpeak !== false) {
        speakCoachReply(toSpeak, {
          autoSpeak: true,
          lang: voicePrefs?.coachSpeechLang ?? "en-IN",
          rate: voicePrefs?.coachSpeechRate ?? 1,
        });
      }
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Coach unavailable");
    } finally {
      setLoading(false);
    }
  }

  async function saveChat() {
    if (messages.length === 0) {
      toast.error("Nothing to save");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/life/coach/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: "study",
          messages: toHistory(messages),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSavedSessionId(data.sessionId);
      toast.success(`Chat saved: ${data.title}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setLoading(false);
    }
  }

  function newChat() {
    stopCoachSpeech();
    setMessages([]);
    setSavedSessionId(undefined);
  }

  const autoSpeak = voicePrefs?.coachAutoSpeak ?? true;

  return (
    <div className="space-y-4">
      <VoiceCoachSettings onChange={setVoicePrefs} />

      <div className="grid gap-2 sm:grid-cols-3">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={cn(
              "rounded-lg border px-3 py-2 text-left text-sm transition-colors",
              mode === m.id ? "border-primary bg-primary/10" : "bg-muted/20 hover:bg-muted/40",
            )}
          >
            <span className="font-medium">{m.label}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">{m.hint}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="secondary" disabled={loading || messages.length === 0} onClick={() => void saveChat()}>
          Save chat
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={loading} onClick={newChat}>
          New chat
        </Button>
        {savedSessionId && (
          <span className="text-xs text-muted-foreground">Saved to history</span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK.map((q) => (
          <Button
            key={q}
            type="button"
            variant="outline"
            size="sm"
            className="h-auto whitespace-normal py-1.5 text-left text-xs"
            disabled={loading}
            onClick={() => void send(q, "text")}
          >
            {q}
          </Button>
        ))}
      </div>

      <div className="flex h-[min(70vh,560px)] flex-col rounded-2xl border bg-card/60">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-xs text-muted-foreground">
            {mode === "plan" && "Formatted plan · uses your schedule"}
            {mode === "conversation" && "Voice-friendly · short replies + one question"}
            {mode === "practice" && "Submit an answer · coach corrects kindly"}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => stopCoachSpeech()}
            title="Stop speaking"
          >
            {autoSpeak ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          </Button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Chats are <strong>not saved</strong> until you click Save chat. Use <strong>Talk</strong> or the mic for
              dialogue; <strong>Correct me</strong> for gentle fixes.
            </p>
          )}
          {messages.map((m, i) => (
            <CoachMessage key={i} role={m.role} content={m.content} />
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Coach is thinking…
            </div>
          )}
          <div ref={bottomRef} />
        </div>
        <form
          className="flex flex-col gap-2 border-t p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send(undefined, "text");
          }}
        >
          {micListening && (
            <p
              className="flex items-center gap-2 text-xs font-medium text-red-600 dark:text-red-400"
              role="status"
              aria-live="polite"
            >
              <span className="relative flex size-2">
                <span className="life-mic-ring absolute inline-flex size-2 rounded-full bg-red-500 opacity-80" />
                <span className="relative inline-flex size-2 rounded-full bg-red-600" />
              </span>
              Microphone on — speak now. It turns off automatically when you finish.
            </p>
          )}
          <div className="flex gap-2">
          {voicePrefs?.coachVoiceInput !== false && (
            <VoiceCoachButton
              disabled={loading}
              onListeningChange={setMicListening}
              onTranscript={(t) => {
                if (mode === "plan") setMode("conversation");
                void send(t, "voice");
              }}
            />
          )}
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              mode === "practice"
                ? "Type or speak your explanation…"
                : "Message your coach…"
            }
            disabled={loading}
          />
          <Button type="submit" disabled={loading}>
            Send
          </Button>
          </div>
        </form>
      </div>
    </div>
  );
}