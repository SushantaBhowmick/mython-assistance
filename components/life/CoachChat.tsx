"use client";

import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  History,
  Loader2,
  MessageCircle,
  RotateCcw,
  Save,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { CoachMessage } from "@/components/life/CoachMessage";
import {
  VoiceCoachSettings,
  type VoicePrefs,
} from "@/components/life/VoiceCoachSettings";
import { VoiceCoachButton } from "@/components/life/VoiceCoachButton";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { coachSuggestionChips } from "@/lib/life/coach-suggestions";
import { speakCoachReply, stopCoachSpeech } from "@/lib/life/voice-client";
import { cn } from "@/lib/utils";

type Message = { role: string; content: string };
type CoachMode = "plan" | "conversation" | "practice";
type CoachSessionRow = { id: string; title: string; updatedAt: string };
type ReplyMeta = {
  provider?: string;
  model?: string;
  latencyMs?: number;
  fellBack?: boolean;
  fallbackFrom?: string;
  fallbackReason?: string;
};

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

const INPUT_MIN_PX = 42;

export function CoachChat() {
  const [savedSessionId, setSavedSessionId] = useState<string | undefined>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [mode, setMode] = useState<CoachMode>("plan");
  const [voicePrefs, setVoicePrefs] = useState<VoicePrefs | null>(null);
  const [micListening, setMicListening] = useState(false);
  const [contextSummary, setContextSummary] = useState<string | null>(null);
  const [contextOpen, setContextOpen] = useState(false);
  const [replyMeta, setReplyMeta] = useState<ReplyMeta | null>(null);
  const [recentSessions, setRecentSessions] = useState<CoachSessionRow[]>([]);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => () => stopCoachSpeech(), []);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/life/coach/context");
        const data = await res.json();
        if (res.ok && data.summary) setContextSummary(data.summary as string);
      } catch {
        /* optional */
      }
    })();
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/life/coach");
        const data = await res.json();
        if (res.ok && Array.isArray(data.sessions)) {
          setRecentSessions(data.sessions as CoachSessionRow[]);
        }
      } catch {
        /* optional */
      }
    })();
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const next = Math.min(el.scrollHeight, 220);
    el.style.height = `${Math.max(next, INPUT_MIN_PX)}px`;
  }, [input]);

  const suggestionChips = useMemo(
    () => coachSuggestionChips(mode, messages),
    [mode, messages],
  );

  function toHistory(msgs: Message[]) {
    return msgs.map((m) => ({
      role: m.role === "USER" ? "USER" : "ASSISTANT",
      content: m.content,
    })) as { role: "USER" | "ASSISTANT"; content: string }[];
  }

  function applyCoachReply(data: {
    reply: string;
    speakText?: string;
    provider?: string;
    model?: string;
    latencyMs?: number;
    fellBack?: boolean;
    fallbackFrom?: string;
    fallbackReason?: string;
  }) {
    if (data.fellBack && data.fallbackReason) {
      console.warn("[coach] AI provider fallback:", data.fallbackReason);
    }
    setReplyMeta({
      provider: data.provider,
      model: data.model,
      latencyMs: data.latencyMs,
      fellBack: data.fellBack,
      fallbackFrom: data.fallbackFrom,
      fallbackReason: data.fallbackReason,
    });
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
    void fetch("/api/life/coach/context")
      .then((r) => r.json())
      .then((ctx) => {
        if (ctx.summary) setContextSummary(ctx.summary as string);
      })
      .catch(() => undefined);
  }

  async function sendWithStream(
    message: string,
    prior: ReturnType<typeof toHistory>,
    channel: "text" | "voice",
  ): Promise<boolean> {
    const res = await fetch("/api/life/coach/stream", {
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

    if (!res.ok || !res.body) return false;

    setStreaming(true);
    setMessages((m) => [...m, { role: "ASSISTANT", content: "" }]);

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let donePayload: {
      reply: string;
      speakText?: string;
      provider?: string;
      model?: string;
      latencyMs?: number;
      fellBack?: boolean;
      fallbackFrom?: string;
      fallbackReason?: string;
    } | null = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const chunks = buffer.split("\n\n");
      buffer = chunks.pop() ?? "";

      for (const chunk of chunks) {
        const dataLine = chunk.split("\n").find((l) => l.startsWith("data:"));
        if (!dataLine) continue;
        try {
          const payload = JSON.parse(dataLine.slice(5).trim()) as {
            type?: string;
            text?: string;
            error?: string;
            reply?: string;
            speakText?: string;
            provider?: string;
            model?: string;
            latencyMs?: number;
            fellBack?: boolean;
            fallbackFrom?: string;
            fallbackReason?: string;
          };
          if (payload.type === "token" && payload.text) {
            const piece = payload.text;
            setMessages((m) => {
              const copy = [...m];
              const last = copy[copy.length - 1];
              if (last?.role === "ASSISTANT") {
                copy[copy.length - 1] = { ...last, content: last.content + piece };
              }
              return copy;
            });
          } else if (payload.type === "done" && payload.reply) {
            donePayload = {
              reply: payload.reply,
              speakText: payload.speakText,
              provider: payload.provider,
              model: payload.model,
              latencyMs: payload.latencyMs,
              fellBack: payload.fellBack,
              fallbackFrom: payload.fallbackFrom,
              fallbackReason: payload.fallbackReason,
            };
            setMessages((m) => {
              const copy = [...m];
              const last = copy[copy.length - 1];
              if (last?.role === "ASSISTANT") {
                copy[copy.length - 1] = { role: "ASSISTANT", content: payload.reply! };
              }
              return copy;
            });
          } else if (payload.type === "error") {
            throw new Error(payload.error ?? "Stream failed");
          }
        } catch (err) {
          if (err instanceof SyntaxError) continue;
          throw err;
        }
      }
    }

    setStreaming(false);
    if (!donePayload?.reply) {
      setMessages((m) => (m.at(-1)?.content ? m : m.slice(0, -1)));
      return false;
    }

    applyCoachReply(donePayload);
    return true;
  }

  async function send(text?: string, channel: "text" | "voice" = "text") {
    const message = (text ?? input).trim();
    if (!message) return;
    const prior = toHistory(messages);
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = `${INPUT_MIN_PX}px`;
    }
    setLoading(true);
    stopCoachSpeech();
    setMessages((m) => [...m, { role: "USER", content: message }]);
    try {
      const streamed = await sendWithStream(message, prior, channel);
      if (!streamed) {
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
        applyCoachReply(data);
      }
    } catch (err) {
      setMessages((m) => {
        if (m.at(-1)?.role === "ASSISTANT" && !m.at(-1)?.content) return m.slice(0, -1);
        return m;
      });
      toast.error(err instanceof Error ? err.message : "Coach unavailable");
    } finally {
      setLoading(false);
      setStreaming(false);
    }
  }

  async function resumeSession(sessionId: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/life/coach?sessionId=${encodeURIComponent(sessionId)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const rows = (data.session?.messages ?? []) as { role: string; content: string }[];
      stopCoachSpeech();
      setMessages(rows.map((r) => ({ role: r.role, content: r.content })));
      setSavedSessionId(sessionId);
      setSessionsOpen(false);
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load chat");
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
      void fetch("/api/life/coach")
        .then((r) => r.json())
        .then((list) => {
          if (Array.isArray(list.sessions)) setRecentSessions(list.sessions as CoachSessionRow[]);
        })
        .catch(() => undefined);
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

  const busy = loading || streaming;

  return (
    <div className="space-y-4">
      <VoiceCoachSettings onChange={setVoicePrefs} />

      {contextSummary && (
        <div className="rounded-xl border bg-muted/10 px-3 py-2">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 text-left text-sm"
            onClick={() => setContextOpen((o) => !o)}
          >
            <span>
              <span className="font-medium text-foreground">What coach knows</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{contextSummary}</span>
            </span>
            {contextOpen ? (
              <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
            )}
          </button>
          {contextOpen && (
            <p className="mt-2 border-t pt-2 text-xs text-muted-foreground">
              Live schedule, tasks, reminders, courses, routines, and finance (INR) refresh on each message.
            </p>
          )}
        </div>
      )}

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
          disabled={busy || messages.length === 0}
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
          disabled={busy}
          onClick={newChat}
        >
          <RotateCcw className="size-3.5" />
          New chat
        </Button>
        {recentSessions.length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5"
            disabled={busy}
            onClick={() => setSessionsOpen((o) => !o)}
          >
            <History className="size-3.5" />
            Recent chats
          </Button>
        )}
        {savedSessionId && (
          <span className="text-xs text-muted-foreground">Saved to history</span>
        )}
      </div>

      {sessionsOpen && recentSessions.length > 0 && (
        <ul className="max-h-48 space-y-1 overflow-y-auto rounded-xl border bg-card/80 p-2 text-sm">
          {recentSessions.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                disabled={busy}
                className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-muted/60 disabled:opacity-50"
                onClick={() => void resumeSession(s.id)}
              >
                <span className="line-clamp-1 font-medium">{s.title}</span>
                <span className="text-xs text-muted-foreground">
                  {new Date(s.updatedAt).toLocaleString()}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex h-[min(78vh,720px)] min-h-[480px] flex-col rounded-2xl border bg-card/60 shadow-sm">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-xs text-muted-foreground">
            {mode === "plan" && "Formatted plan · uses your schedule & local time"}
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
        <div className="flex-1 space-y-4 overflow-y-auto px-3 py-3 sm:px-4">
          {suggestionChips.length > 0 && (
            <div className="border-b border-dashed border-border/60 pb-3">
              <p className="mb-2 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                {messages.length === 0 ? "Try asking" : "Continue with"}
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestionChips.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={busy}
                    onClick={() => void send(q, "text")}
                    className="max-w-full rounded-lg border border-border/70 bg-muted/30 px-2.5 py-1.5 text-left text-xs leading-snug transition-colors hover:bg-muted/60 disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Chats are <strong>not saved</strong> until you click Save chat. Mic behaviour is set under{" "}
              <strong>Voice coach</strong> → Mic mode (default: tap to talk with a longer pause before send).
            </p>
          )}
          {messages.map((m, i) => (
            <CoachMessage key={i} role={m.role} content={m.content} />
          ))}
          {loading && !streaming && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Coach is thinking…
            </div>
          )}
          <div ref={bottomRef} />
        </div>
        <form
          className="flex flex-col gap-2 border-t bg-muted/10 p-3 sm:p-4"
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
                  : "Listening… pauses up to ~5s are OK, then it sends. Tap square to stop."}
            </p>
          )}
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (!loading && input.trim()) void send(undefined, "text");
              }
            }}
            rows={1}
            placeholder={
              mode === "practice"
                ? "Type or use mic — longer answers welcome. Enter to send, Shift+Enter for a new line."
                : "Message your coach… Enter to send, Shift+Enter for new line."
            }
            disabled={busy}
            className="min-h-[42px] max-h-[220px] resize-none overflow-y-auto py-2.5 text-base leading-relaxed"
          />
          <div className="flex flex-wrap items-center justify-end gap-2">
            {process.env.NODE_ENV === "development" && replyMeta?.provider && (
              <span className="mr-auto text-[10px] text-muted-foreground">
                {replyMeta.provider}
                {replyMeta.model ? ` · ${replyMeta.model}` : ""}
                {replyMeta.latencyMs != null ? ` · ${replyMeta.latencyMs}ms` : ""}
                {replyMeta.fellBack && replyMeta.fallbackFrom
                  ? ` · fell back from ${replyMeta.fallbackFrom}`
                  : ""}
                {replyMeta.fallbackReason ? ` · ${replyMeta.fallbackReason.slice(0, 120)}` : ""}
              </span>
            )}
            {voicePrefs?.coachVoiceInput !== false && (
              <VoiceCoachButton
                disabled={busy}
                mode={voicePrefs?.coachMicMode ?? "auto_send"}
                speechLang={voicePrefs?.coachSpeechLang ?? "en-IN"}
                onListeningChange={setMicListening}
                onDraft={
                  (voicePrefs?.coachMicMode ?? "auto_send") === "compose_send" ||
                  (voicePrefs?.coachMicMode ?? "auto_send") === "hold_to_talk"
                    ? setInput
                    : undefined
                }
                onTranscript={(t) => {
                  if (mode === "plan") setMode("conversation");
                  void send(t, "voice");
                }}
              />
            )}
            <Button type="submit" disabled={busy || !input.trim()} className="min-w-24 shrink-0">
              Send
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}