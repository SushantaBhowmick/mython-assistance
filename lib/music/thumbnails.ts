export type ArtworkTier = "fast" | "slow";

export type ArtworkSize = "list" | "hero";

const YT_THUMB = "https://i.ytimg.com/vi";

export function youtubeThumbnailUrl(videoId: string, kind: "mq" | "hq" | "sd" | "max") {
  const file =
    kind === "mq"
      ? "mqdefault.jpg"
      : kind === "hq"
        ? "hqdefault.jpg"
        : kind === "sd"
          ? "sddefault.jpg"
          : "maxresdefault.jpg";
  return `${YT_THUMB}/${videoId}/${file}`;
}

/** Stable list/card thumbnail (480×360). */
export function standardListThumbnail(videoId: string) {
  return youtubeThumbnailUrl(videoId, "hq");
}

export function parseVideoIdFromThumbnailUrl(url: string): string | null {
  const match = url.match(/\/vi(?:_webp)?\/([^/]+)\//);
  return match?.[1] ?? null;
}

export function artworkCandidatesForVideo(
  videoId: string,
  size: ArtworkSize,
  tier: ArtworkTier,
): string[] {
  if (size === "list") {
    return [standardListThumbnail(videoId), youtubeThumbnailUrl(videoId, "mq")];
  }

  if (tier === "slow") {
    return [
      youtubeThumbnailUrl(videoId, "hq"),
      youtubeThumbnailUrl(videoId, "mq"),
    ];
  }

  return [
    youtubeThumbnailUrl(videoId, "max"),
    youtubeThumbnailUrl(videoId, "sd"),
    youtubeThumbnailUrl(videoId, "hq"),
    youtubeThumbnailUrl(videoId, "mq"),
  ];
}

export function resolveArtworkCandidates(
  track: { videoId: string; thumbnailUrl: string },
  size: ArtworkSize,
  tier: ArtworkTier,
): string[] {
  const fromVideo = artworkCandidatesForVideo(track.videoId, size, tier);
  const stable = standardListThumbnail(track.videoId);
  if (size === "list") return fromVideo;

  const extras = fromVideo.filter((u) => u !== stable);
  return [...extras, track.thumbnailUrl, stable].filter(
    (url, i, arr) => url && arr.indexOf(url) === i,
  );
}