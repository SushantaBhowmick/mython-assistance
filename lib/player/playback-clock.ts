import { playerController } from "@/lib/player/player-controller";
import { usePlayerStore } from "@/store/player-store";

/** Read the iframe position and write both currentTime + lastKnownTime. */
export function syncPlaybackTimeFromEngine() {
  if (!playerController.isReady()) return;

  const t = playerController.getCurrentTime();
  if (!Number.isFinite(t) || t < 0) return;

  usePlayerStore.setState({ currentTime: t, lastKnownTime: t });
}

export function applyProgressTick(time: number) {
  if (!Number.isFinite(time) || time < 0) return;

  const state = usePlayerStore.getState();

  if (state.isPlaying) {
    usePlayerStore.setState({ currentTime: time, lastKnownTime: time });
    return;
  }

  // YouTube can briefly report an older position right after pause — don't rewind.
  if (time + 0.75 < state.lastKnownTime) return;

  usePlayerStore.setState({ currentTime: time, lastKnownTime: time });
}