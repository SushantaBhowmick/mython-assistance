export const COACH_MIC_MODES = [
  "auto_send",
  "compose_send",
  "hold_to_talk",
] as const;

export type CoachMicMode = (typeof COACH_MIC_MODES)[number];

export const COACH_SPEECH_VOICE_STYLES = [
  "default",
  "female_warm",
  "female_clear",
  "male_warm",
  "male_clear",
  "narrator",
  "indian_female",
  "indian_male",
] as const;

export type CoachSpeechVoiceStyle = (typeof COACH_SPEECH_VOICE_STYLES)[number];

export const COACH_VOICE_STYLE_LABELS: Record<CoachSpeechVoiceStyle, string> = {
  default: "System default",
  female_warm: "Warm female (Samantha / Zira style)",
  female_clear: "Clear female (Neural / UK style)",
  male_warm: "Warm male (Google US style)",
  male_clear: "Clear male (David / Mark style)",
  narrator: "Calm narrator (slower, steady)",
  indian_female: "Indian female (Heera / Priya style)",
  indian_male: "Indian male (Rishi style)",
};

/** Legacy DB value */
export function normalizeCoachSpeechVoiceStyle(raw: string | null | undefined): CoachSpeechVoiceStyle {
  if (raw === "female") return "female_warm";
  if (raw && (COACH_SPEECH_VOICE_STYLES as readonly string[]).includes(raw)) {
    return raw as CoachSpeechVoiceStyle;
  }
  return "default";
}

/** Pause before auto-send in tap-to-talk mode (beginners need time to think). */
export const COACH_MIC_AUTO_SEND_SILENCE_MS = 2_800;