import type { PhotoType } from "@/lib/photo-rules";
import { keepTrying } from "./keep-trying";
import { ask, put } from "./requests";

/**
 * Uploads one photo with its small picture: get links, send both files straight to the storage, and let the
 * server check that they arrived. Gives back the photo's id. Every step is repeated after a problem.
 */
export async function sendPhoto(
  videoId: string,
  photo: { file: File; type: PhotoType; thumbnail?: Blob },
  onProgress: (part: number) => void,
  cancel: AbortSignal,
) {
  const { file, type, thumbnail } = photo;
  const address = `/api/videos/${videoId}/photos`;

  // The links are only valid for a short time, so every try gets new ones.
  const photoId = await keepTrying(async () => {
    onProgress(0);
    const about = { type, size: file.size, thumbnailSize: thumbnail?.size };
    const links = await ask("POST", address, about, cancel);
    if (thumbnail) await put(links.thumbnailLink, thumbnail, { type: "image/jpeg", cancel });
    await put(links.photoLink, file, {
      type,
      onProgress: (bytes) => onProgress(bytes / file.size),
      cancel,
    });
    return links.photoId;
  }, cancel);
  await keepTrying(
    () => ask("PUT", `${address}/${photoId}`, { type, name: file.name }, cancel),
    cancel,
  );
  return photoId;
}
