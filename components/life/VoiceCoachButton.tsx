"use client";

import { Mic, Square } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  COACH_MIC_AUTO_SEND_SILENCE_MS,
  type CoachMicMode,
} from "@/lib/life/coach-voice-types";
import { stopCoachSpeech } from "@/lib/life/voice-client";
import { cn } from "@/lib/utils";

type RecInstance = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0?: { transcript?: string } }>;
  }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

const HOLD_FLUSH_MS = 320;

export function VoiceCoachButton({
  mode = "auto_send",
  speechLang = "en-IN",
  onTranscript,
  onDraft,
  onListeningChange,
  disabled,
  className,
}: {
  mode?: CoachMicMode;
  speechLang?: string;
  onTranscript?: (text: string) => void;
  onDraft?: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  const [listening, setListening] = useState(false);
  const recRef = useRef<RecInstance | null>(null);
  const draftRef = useRef("");
  const keepListeningRef = useRef(false);
  const silenceTimerRef = useRef<number | null>(null);
  const holdingRef = useRef(false);
  const holdDraftRef = useRef("");
  const pendingHoldSendRef = useRef(false);
  const holdFlushTimerRef = useRef<number | null>(null);
  const holdSendDoneRef = useRef(false);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current != null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const clearHoldFlushTimer = useCallback(() => {
    if (holdFlushTimerRef.current != null) {
      window.clearTimeout(holdFlushTimerRef.current);
      holdFlushTimerRef.current = null;
    }
  }, []);

  const mergeHoldTranscript = useCallback(
    () => (holdDraftRef.current || draftRef.current).trim(),
    [],
  );

  const flushHoldSend = useCallback(() => {
    if (!pendingHoldSendRef.current || holdSendDoneRef.current) return;
    clearHoldFlushTimer();
    holdFlushTimerRef.current = window.setTimeout(() => {
      if (holdSendDoneRef.current) return;
      holdSendDoneRef.current = true;
      pendingHoldSendRef.current = false;

      const text = mergeHoldTranscript();
      if (process.env.NODE_ENV === "development") {
        console.debug(
          "[coach/mic] hold release",
          text ? `${text.length} chars` : "empty (no speech captured)",
        );
      }

      keepListeningRef.current = false;
      setListening(false);
      recRef.current = null;

      if (text && onTranscript) {
        onTranscript(text);
      }
      draftRef.current = "";
      holdDraftRef.current = "";
      onDraft?.("");
      holdSendDoneRef.current = false;
    }, HOLD_FLUSH_MS);
  }, [clearHoldFlushTimer, mergeHoldTranscript, onDraft, onTranscript]);

  const endListening = useCallback(
    (options?: { send?: boolean }) => {
      keepListeningRef.current = false;
      clearSilenceTimer();
      setListening(false);
      recRef.current = null;

      const text = draftRef.current.trim();
      if (options?.send && text && onTranscript) {
        onTranscript(text);
        draftRef.current = "";
        onDraft?.("");
      }
    },
    [clearSilenceTimer, onDraft, onTranscript],
  );

  useEffect(() => {
    onListeningChange?.(listening);
  }, [listening, onListeningChange]);

  useEffect(
    () => () => {
      keepListeningRef.current = false;
      clearSilenceTimer();
      clearHoldFlushTimer();
      recRef.current?.stop();
    },
    [clearHoldFlushTimer, clearSilenceTimer],
  );

  const scheduleAutoSend = useCallback(() => {
    if (mode !== "auto_send" || !onTranscript) return;
    clearSilenceTimer();
    silenceTimerRef.current = window.setTimeout(() => {
      if (!draftRef.current.trim()) return;
      recRef.current?.stop();
      endListening({ send: true });
    }, COACH_MIC_AUTO_SEND_SILENCE_MS);
  }, [clearSilenceTimer, endListening, mode, onTranscript]);

  const startRecognition = useCallback(() => {
    type RecCtor = new () => RecInstance;
    const W = window as Window & {
      webkitSpeechRecognition?: RecCtor;
      SpeechRecognition?: RecCtor;
    };
    const SR = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!SR) {
      toast.error("Speech recognition needs Chrome or Edge on desktop");
      return;
    }

    stopCoachSpeech();
    draftRef.current = "";
    holdDraftRef.current = "";
    holdSendDoneRef.current = false;
    pendingHoldSendRef.current = false;
    onDraft?.("");

    const rec = new SR();
    rec.lang = speechLang;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = true;

    rec.onresult = (event) => {
      let finals = "";
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i]?.[0]?.transcript ?? "";
        if (event.results[i]?.isFinal) finals += piece;
        else interim += piece;
      }
      if (finals) {
        draftRef.current = `${draftRef.current}${draftRef.current ? " " : ""}${finals}`.trim();
      }
      const live = `${draftRef.current}${interim ? (draftRef.current ? " " : "") + interim : ""}`.trim();

      if (mode === "auto_send" && (finals || interim)) {
        scheduleAutoSend();
      }
      if (mode === "compose_send") {
        onDraft?.(live);
      }
      if (mode === "hold_to_talk") {
        holdDraftRef.current = live;
        onDraft?.(live);
      }
    };

    rec.onerror = (event?: unknown) => {
      const code =
        event && typeof event === "object" && "error" in event
          ? String((event as { error?: string }).error)
          : "unknown";

      if ((code === "no-speech" || code === "aborted") && holdingRef.current) {
        return;
      }
      if (code === "aborted" || code === "no-speech") {
        if (mode === "hold_to_talk" && pendingHoldSendRef.current) {
          flushHoldSend();
          return;
        }
        endListening({ send: false });
        return;
      }
      toast.error(
        code === "not-allowed"
          ? "Allow microphone access in browser settings"
          : "Could not capture voice — try again or type instead",
      );
      endListening({ send: false });
    };

    rec.onend = () => {
      if (mode === "hold_to_talk") {
        if (pendingHoldSendRef.current) {
          flushHoldSend();
        } else {
          setListening(false);
          recRef.current = null;
        }
        return;
      }

      if (keepListeningRef.current && recRef.current) {
        try {
          rec.start();
        } catch {
          endListening({ send: false });
        }
        return;
      }

      endListening({ send: false });
    };

    recRef.current = rec;
    keepListeningRef.current = true;
    setListening(true);

    try {
      rec.start();
    } catch {
      endListening({ send: false });
      toast.error("Microphone is busy — try again");
    }
  }, [clearSilenceTimer, endListening, flushHoldSend, mode, onDraft, scheduleAutoSend, speechLang]);

  const toggleTap = useCallback(() => {
    if (mode === "hold_to_talk") return;

    if (listening) {
      clearSilenceTimer();
      const text = draftRef.current.trim();
      keepListeningRef.current = false;
      recRef.current?.stop();
      if (mode === "auto_send" && text && onTranscript) {
        onTranscript(text);
        draftRef.current = "";
        onDraft?.("");
      } else if (mode === "compose_send") {
        onDraft?.(text);
      }
      return;
    }

    startRecognition();
  }, [clearSilenceTimer, listening, mode, onDraft, onTranscript, startRecognition]);

  const releaseHold = useCallback(
    (target?: EventTarget & { releasePointerCapture?: (id: number) => void }, pointerId?: number) => {
      if (mode !== "hold_to_talk") return;
      if (!holdingRef.current && !pendingHoldSendRef.current) return;

      holdingRef.current = false;
      keepListeningRef.current = false;
      pendingHoldSendRef.current = true;

      if (target && pointerId != null) {
        try {
          target.releasePointerCapture?.(pointerId);
        } catch {
          /* ignore */
        }
      }

      recRef.current?.stop();
      flushHoldSend();
    },
    [flushHoldSend, mode],
  );

  const onHoldStart = useCallback(
    (e: React.PointerEvent) => {
      if (mode !== "hold_to_talk" || listening || disabled) return;
      e.preventDefault();
      if (e.currentTarget.setPointerCapture) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }
      holdingRef.current = true;
      holdSendDoneRef.current = false;
      pendingHoldSendRef.current = false;
      startRecognition();
    },
    [disabled, listening, mode, startRecognition],
  );

  const onHoldEnd = useCallback(
    (e: React.PointerEvent) => {
      if (mode !== "hold_to_talk" || !holdingRef.current) return;
      releaseHold(e.currentTarget, e.pointerId);
    },
    [mode, releaseHold],
  );

  const holdMode = mode === "hold_to_talk";

  return (
    <div className={cn("relative shrink-0", className)}>
      {listening && (
        <>
          <span
            className="life-mic-ring pointer-events-none absolute inset-0 rounded-md bg-red-500/25"
            aria-hidden
          />
          <span
            className="life-mic-ring-delayed pointer-events-none absolute inset-0 rounded-md bg-red-500/15"
            aria-hidden
          />
        </>
      )}
      <Button
        type="button"
        variant={listening ? "default" : "outline"}
        size="icon"
        onClick={holdMode ? undefined : toggleTap}
        onPointerDown={holdMode ? (e) => onHoldStart(e) : undefined}
        onPointerUp={holdMode ? (e) => onHoldEnd(e) : undefined}
        onPointerLeave={holdMode ? (e) => onHoldEnd(e) : undefined}
        onPointerCancel={holdMode ? (e) => onHoldEnd(e) : undefined}
        onLostPointerCapture={
          holdMode
            ? () => {
                releaseHold();
              }
            : undefined
        }
        onContextMenu={(e) => holdMode && e.preventDefault()}
        disabled={disabled}
        title={
          holdMode
            ? "Press and hold while you speak"
            : listening
              ? mode === "compose_send"
                ? "Stop — review text, then Send"
                : `Stop (or wait ${COACH_MIC_AUTO_SEND_SILENCE_MS / 1000}s silence to auto-send)`
              : "Start voice input"
        }
        aria-pressed={listening}
        className={cn(
          "relative z-10 touch-none select-none transition-all duration-300",
          listening &&
            "border-red-500/80 bg-red-600 text-white hover:bg-red-600 hover:text-white shadow-md shadow-red-500/35",
        )}
      >
        {listening && !holdMode ? (
          <Square className="life-mic-icon-active size-3.5 fill-current" />
        ) : (
          <Mic className="size-4" />
        )}
      </Button>
    </div>
  );
}