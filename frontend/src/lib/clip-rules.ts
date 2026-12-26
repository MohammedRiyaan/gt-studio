import { START_BYTES } from "./photo-rules";
import type { VideoType } from "./event-rules";

// Which clips can be uploaded. Like photo-rules.ts: the upload screen uses these rules to refuse a file right away,
// and the server uses them again. The render laptop has the same limits (backend/worker/src/clips.py) and measures
// each clip itself.

export const MAX_CLIPS: Record<VideoType, number> = { reel: 10, youtube: 50 };
export const LONGEST_REEL = 60; // seconds, all clips of a reel together
// A phone writes up to 210 MB for 60 seconds in Full HD with 60 pictures a second.
export const MAX_CLIP_MB = 300;
export const MAX_CLIP_BYTES = MAX_CLIP_MB * 1024 * 1024;
export const SHORTEST_CLIP = 3; // seconds
export const LONGEST_CLIP = 60;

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

/** The resolution is only shown, so a clip that doesn't tell it is fine. */
export function readResolution({ width, height }: Record<string, unknown>) {
  const isEdge = (edge: unknown): edge is number =>
    Number.isInteger(edge) && Number(edge) > 0 && Number(edge) <= 16_384; // More than 8K is a mistake.
  return isEdge(width) && isEdge(height) ? { width, height } : {};
}

/** The part of a clip that a video uses, in seconds */
export type Trim = { start: number; end: number };

/**
 * Checks where a clip should start and end. Both come as text from the form. No "trim" and no "problem" means: the
 * whole clip.
 */
export function readTrim(
  startText: string,
  endText: string,
  length: number,
): { trim?: Trim; problem?: string } {
  // Whole hundredths, because the computer can't store most fractions exactly: for it, 3.3 - 0.3 is less than 3.
  const [start, end] = [startText, endText].map((text) => Math.round(Number(text || NaN) * 100));
  const last = Math.round(length * 100);
  if (!(start >= 0 && end <= last))
    return { problem: "Choose a start and an end inside the clip." };
  if (start === 0 && end === last) return {};
  if (end - start < SHORTEST_CLIP * 100) {
    return { problem: `Keep at least ${SHORTEST_CLIP} seconds of the clip.` };
  }
  return { trim: { start: start / 100, end: end / 100 } };
}

/** 72 seconds: "1:12" */
export function formatLength(seconds: number) {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export const explainTooManyClips = (type: VideoType) =>
  `A ${type === "reel" ? "reel" : "YouTube video"} can have at most ${MAX_CLIPS[type]} clips.`;

/** How many seconds a video uses of these clips together. Any of them may be cut. */
export const usedSeconds = (clips: { seconds?: number; trim?: Trim }[]) =>
  clips.reduce((sum, { seconds = 0, trim }) => sum + (trim ? trim.end - trim.start : seconds), 0);

/** Says why a reel can't be made from clips of this length together. Undefined if it is fine. */
export function explainReelLength(seconds: number) {
  if (seconds <= LONGEST_REEL + 0.5) return; // As for one clip
  return `The clips are ${formatLength(seconds)} long together, and a reel can use up to ${formatLength(LONGEST_REEL)}. Cut or remove some of them.`;
}

/**
 * Sorts clips as the render laptop does, by the time in their names: VID_20261220_103045.mp4 comes before
 * 20261220_103101.mp4. It must stay the same as name_order() in backend/worker/src/pipeline.py.
 */
export function comparePlayOrder(a: { name: string }, b: { name: string }) {
  const [first, second] = [a, b].map(({ name }) => {
    const stem = name.replace(/(?<=.)\.[^.]*$/, "");
    return (stem.match(/\d+/g) ?? []).map(BigInt); // Some names have more digits than a normal number can hold.
  });
  for (let i = 0; i < Math.min(first.length, second.length); i++) {
    if (first[i] !== second[i]) return first[i] < second[i] ? -1 : 1;
  }
  if (first.length !== second.length) return first.length - second.length;
  const [one, other] = [a.name.toLowerCase(), b.name.toLowerCase()];
  return one < other ? -1 : one > other ? 1 : 0;
}

// Clips are uploaded in parts, so a bad connection only costs one part and not the whole clip.
const PART_BYTES = 5 * 1024 * 1024; // The storage doesn't accept smaller ones, except for the last.

export const countParts = (clipBytes: number) => Math.ceil(clipBytes / PART_BYTES);

/** Where a part begins and ends in the file. The first part is number 1. */
export function findPart(clipBytes: number, part: number) {
  const start = (part - 1) * PART_BYTES;
  const end = Math.min(clipBytes, start + PART_BYTES);
  return { start, end, bytes: end - start };
}
