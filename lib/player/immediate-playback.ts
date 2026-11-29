"use client";

import type { MusicTrack } from "@/types/music";

import { setSuppressYtEvents } from "@/lib/player/engine-sync";
import { playerController } from "@/lib/player/player-controller";
import { loadYouTubeIframeApi } from "@/lib/player/youtube-types";
import { usePlayerStore } from "@/store/player-store";

/** Keeps HiddenYouTubePlayer in sync so we do not load the same video twice. */
export const engineLoadedVideoId = { current: null as string | null };

let preloadDone = false;

export function preloadYouTubePlayerApi() {
  if (preloadDone || typeof window === "undefined") return;
  preloadDone = true;
  void loadYouTubeIframeApi();
}

/** Start playback on the iframe immediately (user-gesture path — fastest). */
export function tryStartPlayback(track: MusicTrack, startAt = 0): boolean {
  if (!playerController.isReady()) return false;

  engineLoadedVideoId.current = track.videoId;
  setSuppressYtEvents(60);
  playerController.loadVideo(track.videoId, startAt);
  playerController.play();
  return true;
}

/** Called from store when user selects a track — state update + engine in one turn. */
export function onUserSelectTrack(track: MusicTrack, startAt = 0) {
  preloadYouTubePlayerApi();
  const started = tryStartPlayback(track, startAt);
  if (!started) return;

  usePlayerStore.setState({
    playerState: "buffering",
    isPlaying: true,
  });
}

export function onPlayerApiReady() {
  const { currentTrack, isPlaying, lastKnownTime } = usePlayerStore.getState();
  if (!currentTrack || !isPlaying) return;
  if (engineLoadedVideoId.current === currentTrack.videoId) {
    playerController.play();
    return;
  }
  tryStartPlayback(currentTrack, lastKnownTime > 0 ? lastKnownTime : 0);
}