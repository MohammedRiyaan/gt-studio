import {
  isPhotoType,
  MAX_PHOTO_BYTES,
  MAX_PHOTO_MB,
  MAX_PHOTOS,
  MAX_THUMBNAIL_BYTES,
  PHOTO_ENDINGS,
} from "@/lib/photo-rules";
import { photoKeys, uploadLink } from "@/lib/storage";
import { forPhotosOf, refuse } from "@/lib/upload-requests";

const isSize = (size: unknown, max: number): size is number =>
  Number.isInteger(size) && Number(size) > 0 && Number(size) <= max;

/**
 * Step 1 of an upload: checks the login, the video, and the photo's type and size, then gives back short-lived links.
 * With them the browser sends the photo straight to the storage. Step 2 is in [photoId]/route.ts.
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/videos/[videoId]/photos">,
) {
  return forPhotosOf((await params).videoId, request, async (supabase, video, body) => {
    const { type, size, thumbnailSize } = body;
    if (!isPhotoType(type)) return refuse("Only JPG, PNG and HEIC photos can be added.");
    if (!isSize(size, MAX_PHOTO_BYTES)) {
      return refuse(`A photo can have at most ${MAX_PHOTO_MB} MB.`);
    }
    if (thumbnailSize !== undefined && !isSize(thumbnailSize, MAX_THUMBNAIL_BYTES)) {
      return refuse("The small picture is too large.");
    }

    const { count, error } = await supabase
      .from("video_media")
      .select("media_id, media!inner(kind)", { count: "exact", head: true })
      .eq("video_id", video.id)
      .eq("is_removed", false)
      .eq("media.kind", "photo");
    if (error || count === null) throw new Error(`The photos can't be counted: ${error?.message}`);
    if (count >= MAX_PHOTOS) return refuse(`This video already has ${MAX_PHOTOS} photos.`);

    const photoId = crypto.randomUUID();
    const keys = photoKeys(
      { eventId: video.eventId, videoId: video.id, photoId },
      PHOTO_ENDINGS[type],
    );
    return Response.json({
      photoId,
      photoLink: await uploadLink(keys.photo, type, size),
      thumbnailLink:
        thumbnailSize && (await uploadLink(keys.thumbnail, "image/jpeg", thumbnailSize)),
    });
  });
}
