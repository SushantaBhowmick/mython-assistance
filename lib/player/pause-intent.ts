/** True only when the user explicitly tapped pause (not an OS background suspend). */
let userInitiatedPause = false;
let userPauseGuardUntil = 0;

const PAUSE_GUARD_MS = 2_000;

export function markUserPause() {
  userInitiatedPause = true;
  userPauseGuardUntil = Date.now() + PAUSE_GUARD_MS;
}

export function clearUserPause() {
  userInitiatedPause = false;
  userPauseGuardUntil = 0;
}

export function consumeUserPause() {
  if (!userInitiatedPause) return false;
  userInitiatedPause = false;
  return true;
}

/** Block auto-resume nudges right after the user tapped pause. */
export function isUserPauseGuarded() {
  return userInitiatedPause || Date.now() < userPauseGuardUntil;
}
