"use client";

import type { CoachSpeechVoiceStyle } from "@/lib/life/coach-voice-types";

export type CoachVoiceSettings = {
  autoSpeak: boolean;
  lang: string;
  rate: number;
  voiceStyle?: CoachSpeechVoiceStyle;
};

const FEMALE_VOICE_PATTERN =
  /female|samantha|zira|priya|heera|karen|victoria|susan|moira|fiona|tessa|lekha|neural.*f|google.*english.*female/i;

function pickCoachVoice(
  lang: string,
  voiceStyle: CoachSpeechVoiceStyle = "default",
): SpeechSynthesisVoice | undefined {
  if (typeof window === "undefined" || !window.speechSynthesis) return undefined;

  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return undefined;

  const base = lang.split("-")[0]?.toLowerCase() ?? "en";
  const langMatches = voices.filter((v) => v.lang.toLowerCase().startsWith(base));
  const pool = langMatches.length > 0 ? langMatches : voices;

  if (voiceStyle === "female") {
    return (
      pool.find((v) => FEMALE_VOICE_PATTERN.test(v.name)) ??
      pool.find((v) => !/male|david|mark|daniel|james|rishi/i.test(v.name)) ??
      pool[0]
    );
  }

  return (
    pool.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase())) ??
    pool.find((v) => v.default) ??
    pool[0] ??
    voices.find((v) => v.lang.startsWith("en"))
  );
}

export function stopCoachSpeech() {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
}

export function speakCoachReply(text: string, settings: CoachVoiceSettings) {
  if (!settings.autoSpeak || typeof window === "undefined" || !window.speechSynthesis) {
    return;
  }
  stopCoachSpeech();
  const utter = new SpeechSynthesisUtterance(text.slice(0, 2000));
  utter.lang = settings.lang;
  utter.rate = Math.min(1.05, Math.max(0.85, settings.rate));
  utter.pitch = settings.voiceStyle === "female" ? 1.05 : 1;
  const voice = pickCoachVoice(settings.lang, settings.voiceStyle ?? "default");
  if (voice) utter.voice = voice;
  window.speechSynthesis.speak(utter);
}

export function preloadSpeechVoices() {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}