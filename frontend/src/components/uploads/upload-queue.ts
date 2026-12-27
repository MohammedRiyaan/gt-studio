"use client";

import { useSyncExternalStore } from "react";
import {
  type ClipType,
  explainLength,
  explainTooManyClips,
  isClipType,
  MAX_CLIP_BYTES,
  MAX_CLIP_MB,
  MAX_CLIPS,
  readClipType,
} from "@/lib/clip-rules";
import type { VideoType } from "@/lib/event-rules";
import {
  MAX_PHOTO_BYTES,
  MAX_PHOTO_MB,
  MAX_PHOTOS,
  type PhotoType,
  readPhotoType,
  START_BYTES,
  TOO_MANY_PHOTOS,
} from "@/lib/photo-rules";
import type { Media } from "@/lib/videos";
import { type ClipNotes, readClipNotes } from "./clip-notes";
import { type ClipMemory, forgetClip, sendClip } from "./send-clip";
import { sendPhoto } from "./send-photo";
import { closeHeicReader, makeThumbnail } from "./thumbnail";
import { setUploading } from "./while-uploading";

// The list of uploads. It lives outside the page, so uploading goes on while the admin looks at other pages.
// It is gone when the website is closed or reloaded.

// How much runs at the same time: 3 photos, or 1 clip (which sends 3 parts). More doesn't get faster on a phone network.
const PLACES = 3;
const placesFor = ({ type }: Upload) => (isClipType(type) ? PLACES : 1);

export type Upload = {
  key: number;
  videoId: string;
  file: File;
  type?: PhotoType | ClipType;
  /** The length and resolution of a clip */
  notes?: ClipNotes;
  /** "refused" can't be fixed by trying again, "failed" can. */
  state: "waiting" | "sending" | "done" | "failed" | "refused";
  /** Why it was refused or failed */
  problem?: string;
  /** How much was sent, from 0 to 1 */
  sent: number;
  /** Which parts of a clip have arrived */
  memory: ClipMemory;
  /** The address of the small picture in this browser's memory */
  preview?: string;
  /** The address of an uploaded file in this browser's memory, to show or play it */
  link?: string;
  /** Its id in the database, once it has arrived */
  mediaId?: string;
  /** Belongs to the group of files that the progress bar is about */
  isCurrent: boolean;
};

let uploads: Upload[] = [];
/** The uploads that are being sent right now, each with its off switch */
const running = new Map<number, { places: number; control: AbortController }>();
let nextKey = 1;
const listeners = new Set<() => void>();
const nothing: Upload[] = [];

function update(newList: Upload[]) {
  uploads = newList;
  setUploading(uploads.some(isActive));
  listeners.forEach((tell) => tell());
}
const change = (key: number, values: Partial<Upload>) =>
  update(uploads.map((upload) => (upload.key === key ? { ...upload, ...values } : upload)));

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** All uploads since the website was opened, of every video. The page is drawn again when something changes. */
export const useUploads = () =>
  useSyncExternalStore(
    subscribe,
    () => uploads,
    () => nothing,
  );

export const isActive = ({ state }: Upload) => state === "waiting" || state === "sending";

export const useIsUploading = (videoId: string) =>
  useUploads().some((upload) => upload.videoId === videoId && isActive(upload));

/** Checks the chosen files and starts uploading the good ones. "present" is what the video already has. */
export async function addFiles(
  video: { id: string; type: VideoType },
  files: File[],
  present: Media[],
) {
  const checks = await Promise.all(files.map((file) => check(file, video.type)));

  // From here on nothing waits, so two calls can't get in each other's way.
  const ofThisVideo = uploads.filter((upload) => upload.videoId === video.id);
  const isRunning = ofThisVideo.some(isActive);
  const presentIds = new Set(present.map(({ id }) => id));
  const onTheWay = ofThisVideo.filter(
    ({ state, mediaId }) => state !== "refused" && !(mediaId && presentIds.has(mediaId)),
  );
  const known = new Set([...present, ...onTheWay.map(({ file }) => file)].map(describe));
  const removed = new Set(present.filter(({ isRemoved }) => isRemoved).map(describe));
  const used = present.filter(({ isRemoved }) => !isRemoved);
  const countClips =
    used.filter(({ kind }) => kind === "clip").length +
    onTheWay.filter(({ type }) => isClipType(type)).length;
  let freeClips = MAX_CLIPS[video.type] - countClips;
  let freePhotos = MAX_PHOTOS - (used.length + onTheWay.length - countClips);

  const added = files.map((file, index): Upload => {
    const { type, notes } = checks[index];
    let { problem } = checks[index];
    const isClip = isClipType(type);
    if (!problem) {
      if (removed.has(describe(file))) problem = "Already uploaded. Restore it under “Removed”.";
      else if (known.has(describe(file))) problem = "Already chosen for this video.";
      else if (isClip && freeClips <= 0) problem = explainTooManyClips(video.type);
      else if (!isClip && freePhotos <= 0) problem = TOO_MANY_PHOTOS;
    }
    if (!problem) {
      known.add(describe(file));
      if (isClip) freeClips--;
      else freePhotos--;
    }
    return {
      key: nextKey++,
      videoId: video.id,
      file,
      type,
      notes,
      state: problem ? "refused" : "waiting",
      problem,
      sent: 0,
      memory: { arrived: new Set() },
      isCurrent: !problem,
    };
  });

  // Messages about files that were refused earlier are no longer interesting.
  const kept = uploads
    .filter((upload) => upload.videoId !== video.id || upload.state !== "refused")
    .map((upload) =>
      upload.videoId === video.id && !isRunning ? { ...upload, isCurrent: false } : upload,
    );
  update([...kept, ...added]);
  startNext();
}

const describe = ({ name, size }: { name: string; size: number }) => `${name}/${size}`;

/** Looks into the file itself: what is it, and can this video use it? */
async function check(file: File, videoType: VideoType): Promise<Partial<Upload>> {
  try {
    const start = new Uint8Array(await file.slice(0, START_BYTES).arrayBuffer());
    const clipType = readClipType(start);
    if (clipType) {
      if (file.size > MAX_CLIP_BYTES) return { problem: `Larger than ${MAX_CLIP_MB} MB.` };
      const notes = await readClipNotes(file);
      return { type: clipType, notes, problem: explainLength(notes.seconds) };
    }
    const type = readPhotoType(start);
    if (videoType === "reel") {
      return {
        problem: type ? "A reel is made from clips, not from photos." : "Not an MP4 or MOV clip.",
      };
    }
    if (!type) return { problem: "Not a photo (JPG, PNG, HEIC) or a clip (MP4, MOV)." };
    if (file.size > MAX_PHOTO_BYTES) return { problem: `Larger than ${MAX_PHOTO_MB} MB.` };
    return { type };
  } catch {
    return { problem: "The phone couldn't open this file." };
  }
}

export function tryAgain(videoId: string) {
  update(
    uploads.map((upload) =>
      upload.videoId === videoId && upload.state === "failed"
        ? { ...upload, state: "waiting", problem: undefined, isCurrent: true }
        : upload,
    ),
  );
  startNext();
}

/** Takes the files that were refused or failed off the list. */
export function forgetProblems(videoId: string) {
  update(uploads.filter((upload) => upload.videoId !== videoId || !upload.problem));
}

/** Stops everything that is still on its way to this video. What has already arrived stays. */
export function cancelUploads(videoId: string) {
  const cancelled = uploads.filter((upload) => upload.videoId === videoId && isActive(upload));
  update(uploads.filter((upload) => !cancelled.includes(upload)));
  for (const { key, file, type, memory } of cancelled) {
    running.get(key)?.control.abort();
    if (isClipType(type)) forgetClip(videoId, file, type, memory);
  }
}

function startNext() {
  for (;;) {
    const next = uploads.find(({ state }) => state === "waiting");
    const used = [...running.values()].reduce((sum, { places }) => sum + places, 0);
    if (!next || used + placesFor(next) > PLACES) break;
    const control = new AbortController();
    running.set(next.key, { places: placesFor(next), control });
    void upload(next, control.signal).finally(() => {
      running.delete(next.key);
      startNext();
    });
  }
  if (running.size === 0) closeHeicReader();
}

async function upload(
  { key, videoId, file, type, notes, memory, preview }: Upload,
  cancel: AbortSignal,
) {
  change(key, { state: "sending" });
  try {
    if (!type) throw new Error("The type is missing.");
    const thumbnail = await makeThumbnail(file, type);
    cancel.throwIfAborted();
    if (thumbnail && !preview) change(key, { preview: URL.createObjectURL(thumbnail) });
    let shown = -1; // So the first step is always shown, also after "Try again"
    const onProgress = (part: number) => {
      // Only whole steps of 1%, so the page isn't drawn again hundreds of times a second. And only forward: when a
      // piece broke off and is sent again, the percentage waits until it has caught up.
      if (part - shown < 0.01 && part < 1) return;
      shown = part;
      change(key, { sent: part });
    };
    const mediaId = isClipType(type)
      ? await sendClip(videoId, { file, type, notes, thumbnail }, memory, onProgress, cancel)
      : await sendPhoto(videoId, { file, type, thumbnail }, onProgress, cancel);
    change(key, { state: "done", sent: 1, mediaId, link: URL.createObjectURL(file) });
  } catch (error) {
    // After "Cancel" the upload is no longer in the list, so this changes nothing.
    change(key, { state: "failed", problem: error instanceof Error ? error.message : "" });
  }
}
