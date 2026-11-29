import "server-only";

const lastBriefByUser = new Map<string, number>();
const MIN_INTERVAL_MS = 60_000;

export function canGenerateBrief(userId: string): { ok: true } | { ok: false; retryAfterSec: number } {
  const last = lastBriefByUser.get(userId) ?? 0;
  const elapsed = Date.now() - last;
  if (elapsed < MIN_INTERVAL_MS) {
    return {
      ok: false,
      retryAfterSec: Math.ceil((MIN_INTERVAL_MS - elapsed) / 1000),
    };
  }
  return { ok: true };
}

export function markBriefGenerated(userId: string) {
  lastBriefByUser.set(userId, Date.now());
}

const lastCompleteByUser = new Map<string, number>();
const COMPLETE_MIN_INTERVAL_MS = 3_000;

export function canUseAiComplete(
  userId: string,
): { ok: true } | { ok: false; retryAfterSec: number } {
  const last = lastCompleteByUser.get(userId) ?? 0;
  const elapsed = Date.now() - last;
  if (elapsed < COMPLETE_MIN_INTERVAL_MS) {
    return {
      ok: false,
      retryAfterSec: Math.ceil((COMPLETE_MIN_INTERVAL_MS - elapsed) / 1000),
    };
  }
  return { ok: true };
}

export function markAiCompleteUsed(userId: string) {
  lastCompleteByUser.set(userId, Date.now());
}
