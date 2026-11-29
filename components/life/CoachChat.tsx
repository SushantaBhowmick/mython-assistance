"use client";

import { BookOpen, Loader2, MessageCircle, RotateCcw, Save, Sparkles, Volume2, VolumeX } from "lucide-react";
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

const MODES: {
  id: CoachMode;
  label: string;
  hint: string;
  icon: typeof BookOpen;
  activeClass: string;
}[] = [
  {
    id: "plan",
    label: "Study plan",
    hint: "Structured blocks for tonight",
    icon: BookOpen,
    activeClass: "border-violet-500 bg-violet-500/15 ring-1 ring-violet-500/40",
  },
  {
    id: "conversation",
    label: "Talk",
    hint: "Chat like with a friend",
    icon: MessageCircle,
    activeClass: "border-emerald-500 bg-emerald-500/15 ring-1 ring-emerald-500/40",
  },
  {
    id: "practice",
    label: "Correct me",
    hint: "Explain — coach fixes gently",
    icon: Sparkles,
    activeClass: "border-amber-500 bg-amber-500/15 ring-1 ring-amber-500/40",
  },
];

const QUICK = [
  "What should I study in my evening block?",
  "Quiz me on closures — I'll answer out loud.",
  "Two Sum with a sorted array — is it binary search?",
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
          voiceStyle: voicePrefs?.coachSpeechVoiceStyle ?? "default",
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
    setInput("");
  }

  const autoSpeak = voicePrefs?.coachAutoSpeak ?? true;

  return (
    <div className="space-y-4">
      <VoiceCoachSettings onChange={setVoicePrefs} />

      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Mode</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-left text-sm transition-colors",
                  active ? m.activeClass : "border-border bg-muted/15 hover:bg-muted/30",
                )}
              >
                <span className="flex items-center gap-2 font-medium">
                  <Icon className={cn("size-4 shrink-0", active && "text-foreground")} />
                  {m.label}
                </span>
                <span className="mt-1 block pl-6 text-xs text-muted-foreground">{m.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed bg-muted/10 px-3 py-2">
        <Button
          type="button"
          size="sm"
          className="gap-1.5"
          disabled={loading || messages.length === 0}
          onClick={() => void saveChat()}
        >
          <Save className="size-3.5" />
          Save chat
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="gap-1.5"
          disabled={loading}
          onClick={newChat}
        >
          <RotateCcw className="size-3.5" />
          New chat
        </Button>
        {savedSessionId && (
          <span className="text-xs text-muted-foreground">Saved to history</span>
        )}
      </div>

      <div className="rounded-xl border bg-muted/15 p-3">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Try asking
        </p>
        <div className="-mx-1 flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => void send(q, "text")}
              className="min-w-[min(100%,16rem)] max-w-[85vw] shrink-0 rounded-lg border border-border/80 bg-background px-3 py-2 text-left text-xs leading-snug shadow-sm transition-colors hover:bg-muted/50 disabled:opacity-50 sm:max-w-xs"
            >
              {q}
            </button>
          ))}
        </div>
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
              Chats are <strong>not saved</strong> until you click Save chat. Mic behaviour is set under{" "}
              <strong>Voice coach</strong> → Mic mode (default: tap to talk with a longer pause before send).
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
              {voicePrefs?.coachMicMode === "compose_send"
                ? "Listening… text appears below — tap the square, then Send."
                : voicePrefs?.coachMicMode === "hold_to_talk"
                  ? "Hold the mic while you speak, release to send."
                  : "Listening… short pauses are OK (~3s), then it sends. Tap square to stop."}
            </p>
          )}
          <div className="flex gap-2">
            {voicePrefs?.coachVoiceInput !== false && (
              <VoiceCoachButton
                disabled={loading}
                mode={voicePrefs?.coachMicMode ?? "auto_send"}
                speechLang={voicePrefs?.coachSpeechLang ?? "en-IN"}
                onListeningChange={setMicListening}
                onDraft={
                  (voicePrefs?.coachMicMode ?? "auto_send") === "compose_send"
                    ? setInput
                    : undefined
                }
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
                  ? "Type or use mic — send when ready…"
                  : "Message your coach…"
              }
              disabled={loading}
              className="min-w-0 flex-1"
            />
            <Button type="submit" disabled={loading || !input.trim()} className="shrink-0">
              Send
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}