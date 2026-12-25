// Which photos can be uploaded. The upload screen uses these rules to refuse a file right away, and the server
// uses them again, because a request can also be sent without our screen.

export const MAX_PHOTOS = 200; // in one YouTube video
export const TOO_MANY_PHOTOS = `A YouTube video can have at most ${MAX_PHOTOS} photos.`;
export const MAX_PHOTO_MB = 15;
export const MAX_PHOTO_BYTES = MAX_PHOTO_MB * 1024 * 1024;
/** Our small pictures are about 30 KB. */
export const MAX_THUMBNAIL_BYTES = 300 * 1024;

/** Each type with the ending its file gets in the storage. */
export const PHOTO_ENDINGS = { "image/jpeg": "jpg", "image/png": "png", "image/heic": "heic" };
export type PhotoType = keyof typeof PHOTO_ENDINGS;
export const isPhotoType = (type: unknown): type is PhotoType =>
  typeof type === "string" && Object.hasOwn(PHOTO_ENDINGS, type);

/** How much of a file readPhotoType() needs. */
export const START_BYTES = 64;

/**
 * Recognises a photo by its first bytes. A file's name can be wrong (a PDF called "photo.jpg"),
 * and phones often don't say which type a HEIC photo has.
 */
export function readPhotoType(start: Uint8Array): PhotoType | undefined {
  const text = String.fromCharCode(...start.subarray(0, START_BYTES));
  if (text.startsWith("\xff\xd8\xff")) return "image/jpeg";
  if (text.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
  // HEIC: "ftyp", then a list of names that says what is inside
  if (text.slice(4, 8) === "ftyp" && /hei[cxms]/.test(text.slice(8))) return "image/heic";
}
