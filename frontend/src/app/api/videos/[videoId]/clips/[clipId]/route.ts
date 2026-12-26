import {
  CLIP_ENDINGS,
  countParts,
  explainLength,
  explainTooManyClips,
  findPart,
  isClipType,
  MAX_CLIP_BYTES,
  MAX_CLIPS,
  readClipType,
  readResolution,
} from "@/lib/clip-rules";
import { isId } from "@/lib/event-rules";
import { START_BYTES } from "@/lib/photo-rules";
import { deleteParts, joinParts, mediaKeys, partLink, readStart } from "@/lib/storage";
import { addToVideo, countMedia, forUploadsTo, isSize, refuse } from "@/lib/upload-requests";

type Context = RouteContext<"/api/videos/[videoId]/clips/[clipId]">;

/** What each of these requests says about the clip. Undefined if something in it can't be right. */
function readClip(clipId: string, { type, size, uploadId }: Record<string, unknown>) {
  if (!isId(clipId) || !isClipType(type) || !isSize(size, MAX_CLIP_BYTES)) return;
  if (typeof uploadId !== "string" || !/^[\w.~-]{1,1000}$/.test(uploadId)) return;
  return { type, size, uploadId };
}

/** Step 2, once for each part and again after a problem: gives a short-lived link for that part. */
export async function POST(request: Request, { params }: Context) {
  const { videoId, clipId } = await params;
  return forUploadsTo(videoId, "clip", request, async (_supabase, video, body) => {
    const clip = readClip(clipId, body);
    if (!clip || !isSize(body.part, countParts(clip.size))) {
      return refuse("This clip can't be added.");
    }
    const { file } = mediaKeys(video, clipId, CLIP_ENDINGS[clip.type]);
    const { bytes } = findPart(clip.size, body.part);
    return Response.json({ link: await partLink(file, clip.uploadId, body.part, bytes) });
  });
}

/**
 * Step 3: makes one file of the parts, checks it, and only then adds it to the video.
 * Sending this twice is fine. That happens when the first answer got lost on the way to the phone.
 */
export async function PUT(request: Request, { params }: Context) {
  const { videoId, clipId } = await params;
  return forUploadsTo(videoId, "clip", request, async (supabase, video, body) => {
    const clip = readClip(clipId, body);
    if (!clip) return refuse("This clip can't be added.");
    const problem = explainLength(body.seconds);
    if (problem) return refuse(problem);
    // Counted again, because another phone or tab may have added a clip in the meantime.
    if ((await countMedia(supabase, videoId, "clip", clipId)) >= MAX_CLIPS[video.type]) {
      return refuse(explainTooManyClips(video.type));
    }

    const keys = mediaKeys(video, clipId, CLIP_ENDINGS[clip.type]);
    let stored = await readStart(keys.file, START_BYTES);
    if (!stored && (await joinParts(keys.file, clip.uploadId, clip.size))) {
      stored = await readStart(keys.file, START_BYTES);
    }
    if (!stored) return refuse("The clip didn't arrive in the storage.", 409);
    if (stored.size > MAX_CLIP_BYTES || readClipType(stored.start) !== clip.type) {
      return refuse("This file isn't a clip that can be used.");
    }
    return addToVideo(supabase, video, {
      id: clipId,
      kind: "clip",
      name: body.name,
      type: clip.type,
      size: stored.size,
      seconds: Number(body.seconds),
      ...readResolution(body),
      key: keys.file,
      thumbnailKey: (await readStart(keys.thumbnail, START_BYTES)) && keys.thumbnail,
    });
  });
}

/** Instead of step 3, after "Cancel": throws the parts away. */
export async function DELETE(request: Request, { params }: Context) {
  const { videoId, clipId } = await params;
  return forUploadsTo(videoId, "clip", request, async (_supabase, video, body) => {
    const clip = readClip(clipId, body);
    if (!clip) return refuse("This clip can't be cancelled.");
    await deleteParts(mediaKeys(video, clipId, CLIP_ENDINGS[clip.type]).file, clip.uploadId);
    return Response.json({});
  });
}
