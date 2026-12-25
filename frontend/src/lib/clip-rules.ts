import { START_BYTES } from "./photo-rules";
import type { VideoType } from "./event-rules";

// Which clips can be uploaded. Like photo-rules.ts: the upload screen uses these rules to refuse a file right away,
// and the server uses them again. The render laptop has the same limits (backend/worker/src/clips.py) and measures
// each clip itself.

export const MAX_CLIPS: Record<VideoType, number> = { reel: 1, youtube: 50 };
export const MAX_CLIP_MB = 200;
export const MAX_CLIP_BYTES = MAX_CLIP_MB * 1024 * 1024;
const SHORTEST_CLIP = 3; // seconds
const LONGEST_CLIP = 60;

/** Each type with the ending its file gets in the storage. */
export const CLIP_ENDINGS = { "video/mp4": "mp4", "video/quicktime": "mov" };
export type ClipType = keyof typeof CLIP_ENDINGS;
export const isClipType = (type: unknown): type is ClipType =>
  typeof type === "string" && Object.hasOwn(CLIP_ENDINGS, type);

/** Recognises a clip by its first bytes, because a file's name can be wrong. */
export function readClipType(start: Uint8Array): ClipType | undefined {
  const text = String.fromCharCode(...start.subarray(0, START_BYTES));
  if (text.slice(4, 8) !== "ftyp") return;
  const brand = text.slice(8, 12);
  if (brand === "qt  ") return "video/quicktime";
  // Photos (HEIC, AVIF) and sound files (M4A) begin in the same way.
  if (/^(he[iv]|mif|msf|avi|M4[AB])/.test(brand)) return;
  return "video/mp4";
}

/** Says why a clip's length isn't allowed. Undefined if it is fine. */
export function explainLength(seconds: unknown) {
  if (typeof seconds !== "number" || !(seconds > 0)) {
    return "The length of this clip can't be read. The file may be damaged.";
  }
  if (seconds < SHORTEST_CLIP) return `Shorter than ${SHORTEST_CLIP} seconds.`;
  // Phones stop a little late when they are set to 60 seconds, so half a second more is fine.
  if (seconds > LONGEST_CLIP + 0.5) return `Longer than ${LONGEST_CLIP} seconds.`;
}

export const explainTooManyClips = (type: VideoType) =>
  type === "reel"
    ? "A reel is made from exactly one clip. To use another one, remove the current clip first."
    : `A YouTube video can have at most ${MAX_CLIPS.youtube} clips.`;

// Clips are uploaded in parts, so a bad connection only costs one part and not the whole clip.
const PART_BYTES = 5 * 1024 * 1024; // The storage doesn't accept smaller ones, except for the last.

export const countParts = (clipBytes: number) => Math.ceil(clipBytes / PART_BYTES);

/** Where a part begins and ends in the file. The first part is number 1. */
export function findPart(clipBytes: number, part: number) {
  const start = (part - 1) * PART_BYTES;
  const end = Math.min(clipBytes, start + PART_BYTES);
  return { start, end, bytes: end - start };
}
