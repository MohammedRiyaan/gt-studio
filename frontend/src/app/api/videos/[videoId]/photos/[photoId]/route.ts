import { isId } from "@/lib/event-rules";
import {
  isPhotoType,
  MAX_PHOTO_BYTES,
  PHOTO_ENDINGS,
  readPhotoType,
  START_BYTES,
} from "@/lib/photo-rules";
import { mediaKeys, readStart } from "@/lib/storage";
import { addToVideo, forUploadsTo, refuse } from "@/lib/upload-requests";

/**
 * Step 2 of an upload: looks in the storage whether the photo really arrived, and only then adds it to the video.
 * Sending this twice is fine. That happens when the first answer got lost on the way to the phone.
 */
export async function PUT(
  request: Request,
  { params }: RouteContext<"/api/videos/[videoId]/photos/[photoId]">,
) {
  const { videoId, photoId } = await params;
  return forUploadsTo(videoId, "photo", request, async (supabase, video, { type, name }) => {
    if (!isId(photoId) || !isPhotoType(type)) return refuse("This photo can't be added.");

    const keys = mediaKeys(video, photoId, PHOTO_ENDINGS[type]);
    const [photo, thumbnail] = await Promise.all([
      readStart(keys.file, START_BYTES),
      readStart(keys.thumbnail, START_BYTES),
    ]);
    if (!photo) return refuse("The photo didn't arrive in the storage.", 409);
    if (photo.size > MAX_PHOTO_BYTES || readPhotoType(photo.start) !== type) {
      return refuse("This file isn't a photo that can be used.");
    }
    return addToVideo(supabase, video, {
      id: photoId,
      kind: "photo",
      name,
      type,
      size: photo.size,
      key: keys.file,
      thumbnailKey: thumbnail && keys.thumbnail,
    });
  });
}
