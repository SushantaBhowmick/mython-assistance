"use client";

import { Loader2, Mic } from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function VoiceCoachButton({
  onTranscript,
  disabled,
}: {
  onTranscript: (text: string) => void;
  disabled?: boolean;
}) {
  const [listening, setListening] = useState(false);

  const start = useCallback(() => {
    type RecCtor = new () => {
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
    setListening(true);
    rec.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript;
      if (text) onTranscript(text);
    };
    rec.onerror = () => toast.error("Could not capture voice — check mic permission");
    rec.onend = () => setListening(false);
    rec.start();
  }, [onTranscript]);

  return (
    <Button
      type="button"
      variant={listening ? "default" : "outline"}
      size="icon"
      onClick={start}
      disabled={disabled || listening}
      title={listening ? "Listening…" : "Hold to speak (tap to start)"}
      className={cn(listening && "animate-pulse")}
    >
      {listening ? <Loader2 className="size-4 animate-spin" /> : <Mic className="size-4" />}
    </Button>
  );
}