export const COACH_MIC_MODES = [
  "auto_send",
  "compose_send",
  "hold_to_talk",
] as const;

export type CoachMicMode = (typeof COACH_MIC_MODES)[number];

export const COACH_SPEECH_VOICE_STYLES = ["default", "female"] as const;

export type CoachSpeechVoiceStyle = (typeof COACH_SPEECH_VOICE_STYLES)[number];

/** Pause before auto-send in tap-to-talk mode (beginners need time to think). */
export const COACH_MIC_AUTO_SEND_SILENCE_MS = 2_800;