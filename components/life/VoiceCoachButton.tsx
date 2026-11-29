"use client";

import { Mic, Square } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type RecInstance = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: { 0?: { 0?: { transcript?: string } } } }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

export function VoiceCoachButton({
  onTranscript,
  onListeningChange,
  disabled,
  className,
}: {
  onTranscript: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  const [listening, setListening] = useState(false);
  const recRef = useRef<RecInstance | null>(null);

  const endListening = useCallback(() => {
    setListening(false);
    recRef.current = null;
  }, []);

  useEffect(() => {
    onListeningChange?.(listening);
  }, [listening, onListeningChange]);

  useEffect(() => () => recRef.current?.stop(), []);

  const toggle = useCallback(() => {
    if (listening) {
      recRef.current?.stop();
      return;
    }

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

    const rec = new SR();
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    rec.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript;
      if (text) onTranscript(text);
    };

    rec.onerror = () => {
      toast.error("Could not capture voice — check mic permission");
      endListening();
    };

    rec.onend = () => {
      endListening();
    };

    recRef.current = rec;
    setListening(true);

    try {
      rec.start();
    } catch {
      endListening();
      toast.error("Microphone is busy — try again");
    }
  }, [endListening, listening, onTranscript]);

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
        onClick={toggle}
        disabled={disabled}
        title={listening ? "Stop listening" : "Start voice input"}
        aria-pressed={listening}
        aria-label={listening ? "Microphone on — stop" : "Start microphone"}
        className={cn(
          "relative z-10 transition-all duration-300",
          listening &&
            "border-red-500/80 bg-red-600 text-white hover:bg-red-600 hover:text-white shadow-md shadow-red-500/35",
        )}
      >
        {listening ? (
          <Square className="life-mic-icon-active size-3.5 fill-current" />
        ) : (
          <Mic className="size-4" />
        )}
      </Button>
    </div>
  );
}