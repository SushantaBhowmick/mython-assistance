"use client";

import {
  type CoachSpeechVoiceStyle,
  COACH_SPEECH_VOICE_STYLES,
} from "@/lib/life/coach-voice-types";

export type CoachVoiceSettings = {
  autoSpeak: boolean;
  lang: string;
  rate: number;
  voiceStyle?: CoachSpeechVoiceStyle;
};

const FEMALE_WARM =
  /samantha|zira|victoria|susan|karen|moira|female|priya|heera|lekha|neural.*f|google.*english.*female/i;
const FEMALE_CLEAR =
  /aria|jenny|michelle|sonia|hazel|fiona|emma|sarah|tessa|uk english female|neural2.*f/i;
const MALE_WARM =
  /google us english|guy|fred|thomas|male(?!.*female)|en-us/i;
const MALE_CLEAR =
  /david|mark|daniel|james|george|ryan|microsoft.*david|neural.*male/i;
const INDIAN_FEMALE = /heera|priya|neerja|swara|india.*female|hi-IN.*female|bn-IN.*female/i;
const INDIAN_MALE = /rishi|madhur|india.*male|hi-IN.*male|bn-IN.*male/i;
const NARRATOR = /narrat|book|novel|daniel|alex|fred|enhanced/i;

function scoreVoice(voice: SpeechSynthesisVoice, patterns: RegExp[]): number {
  const name = `${voice.name} ${voice.lang}`;
  let score = 0;
  for (let i = 0; i < patterns.length; i++) {
    if (patterns[i]!.test(name)) score += 10 - i;
  }
  if (voice.localService) score += 1;
  return score;
}

function pickFromPool(pool: SpeechSynthesisVoice[], patterns: RegExp[]): SpeechSynthesisVoice | undefined {
  const ranked = pool
    .map((v) => ({ v, score: scoreVoice(v, patterns) }))
    .filter((x) => x.score > 0)
  ranked.sort((a, b) => b.score - a.score);
  return ranked[0]?.v ?? pool.find((v) => patterns.some((p) => p.test(v.name)));
}

function pickCoachVoice(
  lang: string,
  voiceStyle: CoachSpeechVoiceStyle = "default",
): SpeechSynthesisVoice | undefined {
  if (typeof window === "undefined" || !window.speechSynthesis) return undefined;

  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return undefined;

  const base = lang.split("-")[0]?.toLowerCase() ?? "en";
  const locale = lang.toLowerCase();
  const langPool = voices.filter((v) => v.lang.toLowerCase().startsWith(base));
  const exactPool = voices.filter((v) => v.lang.toLowerCase().startsWith(locale));
  const pool = exactPool.length > 0 ? exactPool : langPool.length > 0 ? langPool : voices;

  switch (voiceStyle) {
    case "female_warm":
      return pickFromPool(pool, [FEMALE_WARM]) ?? pickFromPool(voices, [FEMALE_WARM]);
    case "female_clear":
      return pickFromPool(pool, [FEMALE_CLEAR, FEMALE_WARM]) ?? pickFromPool(voices, [FEMALE_CLEAR]);
    case "male_warm":
      return (
        pickFromPool(pool, [MALE_WARM, MALE_CLEAR]) ??
        pickFromPool(voices, [MALE_WARM, /^(?!.*female).*male/i])
      );
    case "male_clear":
      return pickFromPool(pool, [MALE_CLEAR, MALE_WARM]) ?? pickFromPool(voices, [MALE_CLEAR]);
    case "indian_female":
      return (
        pickFromPool(pool, [INDIAN_FEMALE, FEMALE_WARM]) ??
        pickFromPool(voices, [INDIAN_FEMALE, FEMALE_WARM])
      );
    case "indian_male":
      return (
        pickFromPool(pool, [INDIAN_MALE, MALE_CLEAR]) ??
        pickFromPool(voices, [INDIAN_MALE, MALE_WARM])
      );
    case "narrator":
      return (
        pickFromPool(pool, [NARRATOR, MALE_CLEAR, FEMALE_CLEAR]) ??
        pickFromPool(voices, [NARRATOR, MALE_CLEAR])
      );
    case "default":
    default:
      return (
        pool.find((v) => v.lang.toLowerCase().startsWith(locale)) ??
        pool.find((v) => v.default) ??
        pool[0] ??
        voices.find((v) => v.lang.startsWith("en"))
      );
  }
}

export function speechRateForStyle(
  baseRate: number,
  voiceStyle?: CoachSpeechVoiceStyle,
): number {
  const clamped = Math.min(1.15, Math.max(0.8, baseRate));
  if (voiceStyle === "narrator") return Math.min(0.92, clamped * 0.9);
  return clamped;
}

export function speechPitchForStyle(voiceStyle?: CoachSpeechVoiceStyle): number {
  switch (voiceStyle) {
    case "female_warm":
    case "female_clear":
    case "indian_female":
      return 1.06;
    case "male_warm":
    case "male_clear":
    case "indian_male":
      return 0.96;
    case "narrator":
      return 0.94;
    default:
      return 1;
  }
}

export function stopCoachSpeech() {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
}

const SPEAK_PART_SPLIT = "\n---\n";

function speakOnePart(
  text: string,
  settings: CoachVoiceSettings,
  rateMultiplier = 1,
) {
  const style = settings.voiceStyle ?? "default";
  const utter = new SpeechSynthesisUtterance(text.slice(0, 1200));
  utter.lang = settings.lang;
  utter.rate = speechRateForStyle(settings.rate, style) * rateMultiplier;
  utter.pitch = speechPitchForStyle(style);
  const voice = pickCoachVoice(settings.lang, style);
  if (voice) utter.voice = voice;
  window.speechSynthesis.speak(utter);
}

export function speakCoachReply(text: string, settings: CoachVoiceSettings) {
  if (!settings.autoSpeak || typeof window === "undefined" || !window.speechSynthesis) {
    return;
  }
  stopCoachSpeech();
  const parts = text.split(SPEAK_PART_SPLIT).map((p) => p.trim()).filter(Boolean);
  if (parts.length <= 1) {
    speakOnePart(text, settings);
    return;
  }

  const [main, question, ...rest] = parts;
  const style = settings.voiceStyle ?? "default";
  const voice = pickCoachVoice(settings.lang, style);
  const queue = [main, question, ...rest].filter(Boolean) as string[];

  queue.forEach((chunk, index) => {
    const utter = new SpeechSynthesisUtterance(chunk.slice(0, 1200));
    utter.lang = settings.lang;
    const baseRate = speechRateForStyle(settings.rate, style);
    utter.rate = index === 0 ? baseRate : Math.max(0.85, baseRate * 0.92);
    utter.pitch = speechPitchForStyle(style);
    if (voice) utter.voice = voice;
    window.speechSynthesis.speak(utter);
  });
}

export function preloadSpeechVoices() {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

/** For settings UI — list installed voices matching current language (debug/preview). */
export function listVoicesForLang(lang: string): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !window.speechSynthesis) return [];
  const base = lang.split("-")[0]?.toLowerCase() ?? "en";
  return window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(base));
}

export function isKnownVoiceStyle(value: string): value is CoachSpeechVoiceStyle {
  return (COACH_SPEECH_VOICE_STYLES as readonly string[]).includes(value);
}