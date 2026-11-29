"use client";

export type CoachVoiceSettings = {
  autoSpeak: boolean;
  lang: string;
  rate: number;
};

let lastUtterance: SpeechSynthesisUtterance | null = null;

export function stopCoachSpeech() {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  lastUtterance = null;
}

export function speakCoachReply(text: string, settings: CoachVoiceSettings) {
  if (!settings.autoSpeak || typeof window === "undefined" || !window.speechSynthesis) {
    return;
  }
  stopCoachSpeech();
  const utter = new SpeechSynthesisUtterance(text.slice(0, 2000));
  utter.lang = settings.lang;
  utter.rate = settings.rate;
  const voices = window.speechSynthesis.getVoices();
  const preferred =
    voices.find((v) => v.lang.startsWith(settings.lang.split("-")[0] ?? "en") && !v.localService) ??
    voices.find((v) => v.lang.startsWith("en"));
  if (preferred) utter.voice = preferred;
  lastUtterance = utter;
  window.speechSynthesis.speak(utter);
}

export function preloadSpeechVoices() {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}