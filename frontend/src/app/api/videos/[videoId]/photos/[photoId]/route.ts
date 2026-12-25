import { isId } from "@/lib/event-rules";
import {
  isPhotoType,
  MAX_PHOTO_BYTES,
  PHOTO_ENDINGS,
  readPhotoType,
  START_BYTES,
} from "@/lib/photo-rules";
import { photoKeys, readStart } from "@/lib/storage";
import { forPhotosOf, refuse, VIDEO_IS_GONE } from "@/lib/upload-requests";

/**
 * Step 2 of an upload: looks in the storage whether the photo really arrived, and only then adds it to the video.
 * Sending this twice is fine. That happens when the first answer got lost on the way to the phone.
 */
export async function PUT(
  request: Request,
  { params }: RouteContext<"/api/videos/[videoId]/photos/[photoId]">,
) {
  const { videoId, photoId } = await params;
  return forPhotosOf(videoId, request, async (supabase, video, { type, name }) => {
    if (!isId(photoId) || !isPhotoType(type)) return refuse("This photo can't be added.");

    const keys = photoKeys({ eventId: video.eventId, videoId, photoId }, PHOTO_ENDINGS[type]);
    const [photo, thumbnail] = await Promise.all([
      readStart(keys.photo, START_BYTES),
      readStart(keys.thumbnail, START_BYTES),
    ]);
    if (!photo) return refuse("The photo didn't arrive in the storage.", 409);
    if (photo.size > MAX_PHOTO_BYTES || readPhotoType(photo.start) !== type) {
      return refuse("This file isn't a photo that can be used.");
    }

    // "ignoreDuplicates" is what makes sending this twice harmless.
    const once = { ignoreDuplicates: true };
    const { error: mediaError } = await supabase.from("media").upsert(
      {
        id: photoId,
        event_id: video.eventId,
        kind: "photo",
        file_name: cleanName(name),
        file_type: type,
        size_bytes: photo.size,
        storage_key: keys.photo,
        thumbnail_key: thumbnail ? keys.thumbnail : null,
        status: "ready",
      },
      { ...once, onConflict: "id" },
    );
    const { error } = mediaError
      ? { error: mediaError }
      : await supabase
          .from("video_media")
          .upsert(
            { video_id: videoId, media_id: photoId, event_id: video.eventId },
            { ...once, onConflict: "video_id,media_id" },
          );
    // 23503: the event or video was deleted in the meantime
    if (error?.code === "23503") return refuse(VIDEO_IS_GONE, 404);
    if (error) throw new Error(`The photo can't be saved: ${error.message}`);
    return Response.json({ photoId });
  });
}

/** The name comes from a phone, so it can be anything. The database can't store some invisible characters. */
function cleanName(name: unknown) {
  const visible = String(name ?? "").replace(/[\p{Cc}\p{Cs}]/gu, "");
  return [...visible].slice(0, 200).join("").trim() || "Photo";
}
