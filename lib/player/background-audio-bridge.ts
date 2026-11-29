"use client";

import {
  holdMediaSession,
  persistMediaSessionSnapshot,
} from "@/lib/media-session";
import { setSuppressYtEvents } from "@/lib/player/engine-sync";
import { playerController } from "@/lib/player/player-controller";
import { usePlayerStore } from "@/store/player-store";

let bridgeAudio: HTMLAudioElement | null = null;
let bridgeActive = false;
let bridgeVideoId: string | null = null;
let clockTimer: number | null = null;
let starting = false;

export function isBackgroundAudioBridgeActive() {
  return bridgeActive;
}

function ensureBridgeAudio() {
  if (bridgeAudio) return bridgeAudio;
  bridgeAudio = new Audio();
  bridgeAudio.preload = "auto";
  bridgeAudio.setAttribute("playsinline", "true");
  bridgeAudio.crossOrigin = "anonymous";

  bridgeAudio.addEventListener("ended", () => {
    const { autoplayRelated } = usePlayerStore.getState();
    if (autoplayRelated) usePlayerStore.getState().next();
    else usePlayerStore.getState().pause();
  });

  return bridgeAudio;
}

function stopBridgeClock() {
  if (clockTimer == null) return;
  window.clearInterval(clockTimer);
  clockTimer = null;
}

function startBridgeClock() {
  stopBridgeClock();
  clockTimer = window.setInterval(() => {
    if (!bridgeActive || !bridgeAudio) return;
    const t = bridgeAudio.currentTime;
    if (!Number.isFinite(t) || t < 0) return;
    const store = usePlayerStore.getState();
    store.setCurrentTime(t);
    store.setLastKnownTime(t);
    if (store.currentTrack) {
      persistMediaSessionSnapshot(store.currentTrack, true, store.duration, t);
    }
  }, 280);
}

function readEngineTime() {
  if (playerController.isReady()) {
    const live = playerController.getCurrentTime();
    if (Number.isFinite(live) && live >= 0) return live;
  }
  return usePlayerStore.getState().lastKnownTime;
}

/** Proxy audio while tab/PWA is hidden — iframe is paused to avoid double audio. */
export async function startBackgroundAudioBridge(): Promise<boolean> {
  if (starting || bridgeActive) return bridgeActive;
  const { currentTrack, isPlaying } = usePlayerStore.getState();
  if (!currentTrack || !isPlaying) return false;

  starting = true;
  try {
    const response = await fetch(
      `/api/youtube/stream?videoId=${encodeURIComponent(currentTrack.videoId)}`,
    );
    if (!response.ok) return false;

    const body = (await response.json()) as { url?: string };
    if (!body.url) return false;

    const audio = ensureBridgeAudio();
    const startAt = Math.max(0, readEngineTime());

    if (bridgeVideoId !== currentTrack.videoId) {
      audio.src = body.url;
      bridgeVideoId = currentTrack.videoId;
    }

    audio.currentTime = startAt;
    await audio.play();

    if (playerController.isReady()) {
      setSuppressYtEvents(500);
      playerController.pause();
    }

    bridgeActive = true;
    holdMediaSession(currentTrack);
    startBridgeClock();
    return true;
  } catch {
    return false;
  } finally {
    starting = false;
  }
}

export function stopBackgroundAudioBridge(options?: { resumeIframe?: boolean }) {
  const resumeIframe = options?.resumeIframe ?? true;

  if (!bridgeActive) return;

  const audio = bridgeAudio;
  const handoffTime =
    audio && Number.isFinite(audio.currentTime) && audio.currentTime > 0
      ? audio.currentTime
      : readEngineTime();

  stopBridgeClock();
  bridgeActive = false;

  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
  bridgeVideoId = null;

  if (!playerController.isReady()) {
    usePlayerStore.setState({ currentTime: handoffTime, lastKnownTime: handoffTime });
    return;
  }

  setSuppressYtEvents(450);
  playerController.seekTo(handoffTime);
  usePlayerStore.setState({ currentTime: handoffTime, lastKnownTime: handoffTime });

  if (resumeIframe && usePlayerStore.getState().isPlaying) {
    requestAnimationFrame(() => playerController.play());
  }
}

export async function syncBackgroundBridgeForTrackChange() {
  if (!bridgeActive) return;
  const { currentTrack, isPlaying } = usePlayerStore.getState();
  if (!currentTrack || !isPlaying) {
    stopBackgroundAudioBridge();
    return;
  }

  bridgeActive = false;
  bridgeVideoId = null;
  await startBackgroundAudioBridge();
}