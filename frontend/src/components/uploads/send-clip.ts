import { type ClipType, countParts, findPart } from "@/lib/clip-rules";
import type { ClipNotes } from "./clip-notes";
import { keepTrying } from "./keep-trying";
import { ask, NotArrived, put } from "./requests";

const PARTS_AT_ONCE = 3;

/** What has already arrived. It is kept after a failure, so "Try again" only sends the rest. */
export type ClipMemory = { clipId?: string; uploadId?: string; arrived: Set<number> };

type Clip = { file: File; type: ClipType; notes?: ClipNotes };

/**
 * Uploads one clip with its still picture. The clip goes to the storage in small parts, and only a part that failed
 * is sent again. In the end the server puts the parts together. Gives back the clip's id.
 */
export async function sendClip(
  videoId: string,
  { file, type, notes, thumbnail }: Clip & { thumbnail?: Blob },
  memory: ClipMemory,
  onProgress: (part: number) => void,
  cancel: AbortSignal,
) {
  const about = { type, size: file.size, ...notes };
  const address = `/api/videos/${videoId}/clips`;

  if (!memory.uploadId) {
    await keepTrying(async () => {
      const start = await ask(
        "POST",
        address,
        { ...about, thumbnailSize: thumbnail?.size },
        cancel,
      );
      if (thumbnail) await put(start.thumbnailLink, thumbnail, { type: "image/jpeg", cancel });
      memory.clipId = start.clipId;
      memory.uploadId = start.uploadId;
    }, cancel);
  }
  const { clipId, uploadId, arrived } = memory;

  const parts = Array.from({ length: countParts(file.size) }, (_, index) => index + 1);
  const sent = parts.map((part) => (arrived.has(part) ? findPart(file.size, part).bytes : 0));
  function report(part: number, bytes: number) {
    sent[part - 1] = bytes;
    onProgress(sent.reduce((sum, one) => sum + one, 0) / file.size);
  }

  const waiting = parts.filter((part) => !arrived.has(part));
  const failure = new AbortController(); // When one part fails for good, the others stop too.
  const stop = AbortSignal.any([cancel, failure.signal]);
  async function sendParts() {
    for (let part = waiting.shift(); part; part = waiting.shift()) {
      const number = part;
      const { start, end, bytes } = findPart(file.size, number);
      await keepTrying(async () => {
        report(number, 0);
        // A link is only valid for a short time, so every try gets a new one.
        const { link } = await ask(
          "POST",
          `${address}/${clipId}`,
          { ...about, uploadId, part: number },
          stop,
        );
        const onPartProgress = (sentBytes: number) => report(number, sentBytes);
        await put(link, file.slice(start, end), { onProgress: onPartProgress, cancel: stop });
      }, stop);
      arrived.add(number);
      report(number, bytes);
    }
  }
  try {
    await Promise.all(Array.from({ length: PARTS_AT_ONCE }, sendParts));
  } catch (error) {
    failure.abort();
    throw error;
  }

  try {
    const finish = { ...about, uploadId, name: file.name };
    await keepTrying(() => ask("PUT", `${address}/${clipId}`, finish, cancel), cancel);
  } catch (error) {
    if (error instanceof NotArrived) {
      memory.uploadId = undefined; // "Try again" then starts from the beginning.
      arrived.clear();
    }
    throw error;
  }
  return clipId!;
}

/** Tells the server to throw the parts of a cancelled clip away. Without an answer they are deleted after a day. */
export function forgetClip(videoId: string, file: File, type: ClipType, memory: ClipMemory) {
  const { clipId, uploadId } = memory;
  if (!uploadId) return;
  const address = `/api/videos/${videoId}/clips/${clipId}`;
  ask("DELETE", address, { type, size: file.size, uploadId }).catch(() => {});
}
