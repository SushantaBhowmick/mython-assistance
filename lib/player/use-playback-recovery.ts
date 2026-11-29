"use client";

import { useEffect } from "react";

import { onDocumentVisibilityChange } from "@/lib/player/visibility-playback";

/** Keep playback alive when the app is minimized or returns to the foreground. */
export function usePlaybackRecovery() {
  useEffect(() => {
    function onLifecycle() {
      onDocumentVisibilityChange();
    }

    document.addEventListener("visibilitychange", onLifecycle);
    window.addEventListener("pageshow", onLifecycle);

    return () => {
      document.removeEventListener("visibilitychange", onLifecycle);
      window.removeEventListener("pageshow", onLifecycle);
    };
  }, []);
}
