import type { MusicTrack } from "@/types/music";

export function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/\(official.*?\)/gi, "")
    .replace(/\[.*?\]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function dedupeTracks(tracks: MusicTrack[]): MusicTrack[] {
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  const out: MusicTrack[] = [];

  for (const track of tracks) {
    if (seenIds.has(track.videoId)) continue;
    const titleKey = normalizeTitleKey(track.title);
    if (titleKey && seenTitles.has(titleKey)) continue;
    seenIds.add(track.videoId);
    if (titleKey) seenTitles.add(titleKey);
    out.push(track);
  }

  return out;
}

/** Round-robin by channel so search/history does not play the same artist back-to-back. */
function diversifyByChannel(tracks: MusicTrack[]): MusicTrack[] {
  const buckets = new Map<string, MusicTrack[]>();
  for (const t of tracks) {
    const key = t.channelTitle?.trim() || "unknown";
    const list = buckets.get(key) ?? [];
    list.push(t);
    buckets.set(key, list);
  }

  const queues = [...buckets.values()];
  const out: MusicTrack[] = [];
  let added = true;

  while (added) {
    added = false;
    for (const q of queues) {
      const next = q.shift();
      if (next) {
        out.push(next);
        added = true;
      }
    }
  }

  return out;
}

export function buildSmartPlaybackQueue(
  selected: MusicTrack,
  candidates: MusicTrack[],
  options?: { diversify?: boolean; max?: number },
): MusicTrack[] {
  const max = options?.max ?? 60;
  const pool = dedupeTracks([
    selected,
    ...candidates.filter((c) => c.videoId !== selected.videoId),
  ]);

  const tail = pool.slice(1);
  const orderedTail = options?.diversify !== false ? diversifyByChannel(tail) : tail;

  return [selected, ...orderedTail].slice(0, max);
}

export function buildHomePlaybackQueue(
  selected: MusicTrack,
  sources: {
    recommendations?: MusicTrack[];
    recent?: MusicTrack[];
    favorites?: MusicTrack[];
    discoveries?: MusicTrack[];
  },
): MusicTrack[] {
  const merged = [
  ...sources.recommendations ?? [],
  ...sources.favorites ?? [],
  ...sources.discoveries ?? [],
  ...sources.recent ?? [],
  ];
  return buildSmartPlaybackQueue(selected, merged, { diversify: true, max: 80 });
}