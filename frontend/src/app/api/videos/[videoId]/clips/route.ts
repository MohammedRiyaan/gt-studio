import {
  CLIP_ENDINGS,
  explainLength,
  explainTooManyClips,
  isClipType,
  MAX_CLIP_BYTES,
  MAX_CLIP_MB,
  MAX_CLIPS,
} from "@/lib/clip-rules";
import { MAX_THUMBNAIL_BYTES } from "@/lib/photo-rules";
import { mediaKeys, startParts, uploadLink } from "@/lib/storage";
import { countMedia, forUploadsTo, isSize, refuse } from "@/lib/upload-requests";

/**
 * Step 1 of a clip's upload: checks the login, the video, and the clip's type, size and length, then prepares the
 * storage for a file in parts. The next steps are in [clipId]/route.ts.
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/videos/[videoId]/clips">,
) {
  const { videoId } = await params;
  return forUploadsTo(videoId, "clip", request, async (supabase, video, body) => {
    const { type, size, seconds, thumbnailSize } = body;
    if (!isClipType(type)) return refuse("Only MP4 and MOV clips can be added.");
    if (!isSize(size, MAX_CLIP_BYTES)) return refuse(`A clip can have at most ${MAX_CLIP_MB} MB.`);
    const problem = explainLength(seconds);
    if (problem) return refuse(problem);
    if (thumbnailSize !== undefined && !isSize(thumbnailSize, MAX_THUMBNAIL_BYTES)) {
      return refuse("The small picture is too large.");
    }
    if ((await countMedia(supabase, videoId, "clip")) >= MAX_CLIPS[video.type]) {
      return refuse(explainTooManyClips(video.type));
    }

    const clipId = crypto.randomUUID();
    const keys = mediaKeys(video, clipId, CLIP_ENDINGS[type]);
    return Response.json({
      clipId,
      uploadId: await startParts(keys.file, type),
      thumbnailLink:
        thumbnailSize && (await uploadLink(keys.thumbnail, "image/jpeg", thumbnailSize)),
    });
  });
}
