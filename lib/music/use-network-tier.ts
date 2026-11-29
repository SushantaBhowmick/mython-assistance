"use client";

import { useEffect, useState } from "react";

import type { ArtworkTier } from "@/lib/music/thumbnails";

type EffectiveType = "slow-2g" | "2g" | "3g" | "4g" | string;

function readTierFromNavigator(): ArtworkTier {
  if (typeof navigator === "undefined") return "fast";

  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: EffectiveType } })
    .connection;

  if (connection?.saveData) return "slow";

  const type = connection?.effectiveType;
  if (type === "slow-2g" || type === "2g" || type === "3g") return "slow";

  return "fast";
}

/** Client hint for artwork quality and lighter home loads on constrained networks. */
export function useNetworkTier(): ArtworkTier {
  const [tier, setTier] = useState<ArtworkTier>("fast");

  useEffect(() => {
    const apply = () => setTier(readTierFromNavigator());
    apply();

    const connection = (navigator as Navigator & { connection?: { addEventListener?: (t: string, fn: () => void) => void; removeEventListener?: (t: string, fn: () => void) => void } })
      .connection;

    connection?.addEventListener?.("change", apply);
    return () => connection?.removeEventListener?.("change", apply);
  }, []);

  return tier;
}

export function getRecommendationLimit(tier: ArtworkTier) {
  return tier === "slow" ? 12 : 20;
}

export function getRelatedLimit(tier: ArtworkTier) {
  return tier === "slow" ? 14 : 25;
}