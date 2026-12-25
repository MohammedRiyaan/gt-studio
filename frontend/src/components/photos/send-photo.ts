import type { PhotoType } from "@/lib/photo-rules";
import { keepTrying, Refused } from "./keep-trying";

const LONGEST_SILENCE = 30_000; // milliseconds. A dead connection often gives no error, it just stops.
const LOST = "The connection was lost.";

/**
 * Uploads one photo with its small picture: get links, send both files straight to the storage, and let the
 * server check that they arrived. Gives back the photo's id. Every step is repeated after a problem.
 */
export async function sendPhoto(
  videoId: string,
  photo: { file: File; type: PhotoType; thumbnail?: Blob },
  onProgress: (part: number) => void,
) {
  const { file, type, thumbnail } = photo;
  const address = `/api/videos/${videoId}/photos`;

  // The links are only valid for a short time, so every try gets new ones.
  const photoId = await keepTrying(async () => {
    onProgress(0);
    const links = await ask("POST", address, {
      type,
      size: file.size,
      thumbnailSize: thumbnail?.size,
    });
    if (thumbnail) await put(links.thumbnailLink, "image/jpeg", thumbnail);
    await put(links.photoLink, type, file, onProgress);
    return links.photoId;
  });
  await keepTrying(() => ask("PUT", `${address}/${photoId}`, { type, name: file.name }));
  return photoId;
}

/** Sends a question to our own server. */
async function ask(method: string, address: string, body: object): Promise<Record<string, string>> {
  let response;
  try {
    response = await fetch(address, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(LONGEST_SILENCE),
    });
  } catch {
    throw new Error(LOST);
  }
  const answer = await response.json().catch(() => ({}));
  if (response.ok) return answer;
  const problem = answer.problem ?? "The website didn't answer properly.";
  throw response.status < 500 ? new Refused(problem) : new Error(problem);
}

/** Sends a file to the storage. XMLHttpRequest is old, but fetch() can't report how much has been sent. */
function put(link: string, type: string, file: Blob, onProgress?: (part: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    let timer: ReturnType<typeof setTimeout>;
    const watch = () => {
      clearTimeout(timer);
      timer = setTimeout(() => request.abort(), LONGEST_SILENCE);
    };
    request.upload.onprogress = ({ loaded, total }) => {
      watch();
      onProgress?.(loaded / total);
    };
    request.onloadend = () => {
      clearTimeout(timer);
      if (request.status === 200) resolve();
      // Status 0: no answer at all
      else reject(new Error(request.status === 0 ? LOST : "The storage didn't accept the photo."));
    };
    request.open("PUT", link);
    request.setRequestHeader("Content-Type", type);
    watch();
    request.send(file);
  });
}
