"use client";

import { useSyncExternalStore } from "react";
import {
  MAX_PHOTO_BYTES,
  MAX_PHOTO_MB,
  MAX_PHOTOS,
  type PhotoType,
  readPhotoType,
  START_BYTES,
} from "@/lib/photo-rules";
import { sendPhoto } from "./send-photo";
import { closeHeicReader, makeThumbnail } from "./thumbnail";

// The list of uploads. It lives outside the page, so uploading goes on while the admin looks at other pages.
// It is gone when the website is closed or reloaded.

const AT_ONCE = 3; // More at the same time doesn't get faster on a phone network

export type Upload = {
  key: number;
  videoId: string;
  file: File;
  type?: PhotoType;
  /** "refused" can't be fixed by trying again, "failed" can. */
  state: "waiting" | "sending" | "done" | "failed" | "refused";
  /** Why it was refused or failed */
  problem?: string;
  /** How much was sent, from 0 to 1 */
  sent: number;
  /** The address of the small picture in this browser's memory */
  preview?: string;
  /** Its id in the database, once it has arrived */
  photoId?: string;
  /** Belongs to the group of photos that the progress bar is about */
  isCurrent: boolean;
};

let uploads: Upload[] = [];
let running = 0;
let nextKey = 1;
const listeners = new Set<() => void>();
const nothing: Upload[] = [];

function update(newList: Upload[]) {
  uploads = newList;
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

/** Checks the chosen files and starts uploading the good ones. "present" are the photos the video already has. */
export async function addPhotos(
  videoId: string,
  files: File[],
  present: { id: string; name: string; size: number }[],
) {
  const types = await Promise.all(files.map(readType));

  // From here on nothing waits, so two calls can't get in each other's way.
  const ofThisVideo = uploads.filter((upload) => upload.videoId === videoId);
  const isRunning = ofThisVideo.some(isActive);
  const presentIds = new Set(present.map(({ id }) => id));
  const onTheWay = ofThisVideo.filter(
    ({ state, photoId }) => state !== "refused" && !(photoId && presentIds.has(photoId)),
  );
  const known = new Set([...present, ...onTheWay.map(({ file }) => file)].map(describe));
  let free = MAX_PHOTOS - present.length - onTheWay.length;

  const added = files.map((file, index): Upload => {
    const type = types[index];
    let problem;
    if (type === "unreadable") problem = "The phone couldn't open this file.";
    else if (!type) problem = "Not a JPG, PNG or HEIC photo.";
    else if (file.size > MAX_PHOTO_BYTES) problem = `Larger than ${MAX_PHOTO_MB} MB.`;
    else if (known.has(describe(file))) problem = "Already chosen for this video.";
    else if (free <= 0) problem = `A YouTube video can have at most ${MAX_PHOTOS} photos.`;
    else {
      known.add(describe(file));
      free--;
    }
    return {
      key: nextKey++,
      videoId,
      file,
      type: type === "unreadable" ? undefined : type,
      state: problem ? "refused" : "waiting",
      problem,
      sent: 0,
      isCurrent: !problem,
    };
  });

  // Messages about files that were refused earlier are no longer interesting.
  const kept = uploads
    .filter((upload) => upload.videoId !== videoId || upload.state !== "refused")
    .map((upload) =>
      upload.videoId === videoId && !isRunning ? { ...upload, isCurrent: false } : upload,
    );
  update([...kept, ...added]);
  startNext();
}

const describe = ({ name, size }: { name: string; size: number }) => `${name}/${size}`;

async function readType(file: File) {
  try {
    const start = await file.slice(0, START_BYTES).arrayBuffer();
    return readPhotoType(new Uint8Array(start));
  } catch {
    return "unreadable";
  }
}

export function tryAgain(videoId: string) {
  update(
    uploads.map((upload) =>
      upload.videoId === videoId && upload.state === "failed"
        ? { ...upload, state: "waiting", problem: undefined, sent: 0, isCurrent: true }
        : upload,
    ),
  );
  startNext();
}

/** Takes the files that were refused or failed off the list. */
export function forgetProblems(videoId: string) {
  update(uploads.filter((upload) => upload.videoId !== videoId || !upload.problem));
}

function startNext() {
  while (running < AT_ONCE) {
    const next = uploads.find(({ state }) => state === "waiting");
    if (!next) break;
    running++;
    void upload(next).finally(() => {
      running--;
      startNext();
    });
  }
  if (running === 0) closeHeicReader();
}

async function upload({ key, videoId, file, type, preview }: Upload) {
  change(key, { state: "sending" });
  try {
    if (!type) throw new Error("The type is missing.");
    const thumbnail = await makeThumbnail(file, type === "image/heic");
    if (thumbnail && !preview) change(key, { preview: URL.createObjectURL(thumbnail) });
    let shown = 0;
    const photoId = await sendPhoto(videoId, { file, type, thumbnail }, (part) => {
      // Only whole steps of 2%, so the page isn't drawn again hundreds of times a second
      if (Math.abs(part - shown) < 0.02 && part < 1) return;
      shown = part;
      change(key, { sent: part });
    });
    change(key, { state: "done", sent: 1, photoId });
  } catch (error) {
    change(key, { state: "failed", problem: error instanceof Error ? error.message : "" });
  }
}
