"use server";

import { after } from "next/server";
import { explainIfNotAdmin } from "./account";
import {
  explainReelLength,
  explainTooManyClips,
  MAX_CLIPS,
  readTrim,
  usedSeconds,
} from "./clip-rules";
import { checkDownloads } from "./download-check";
import {
  checkEventDate,
  checkEventName,
  checkVideoTitle,
  checkVideoType,
  isId,
  tidy,
  type VideoType,
} from "./event-rules";
import { MAX_PHOTOS, TOO_MANY_PHOTOS } from "./photo-rules";
import { checkMusic, checkQuality, explainTooLittle } from "./render-rules";
import type { Result } from "./result";
import { deleteEventFiles, deleteFolder, deleteVideoFiles } from "./storage";
import { forgetStorage } from "./storage-space";
import { createClient } from "./supabase/server";
import { isGone } from "./upload-age";
import { deleteUsed } from "./used-uploads";

// What the buttons and forms for events and their videos do on the server. Anybody on the internet can call these, so
// each one checks the login and its input itself. The rules in database/ are the last lock.

// A slow answer can still have been saved, so this must not promise that nothing happened.
const NO_ANSWER =
  "The database didn't answer in time. Check in Events whether it worked, then try again.";
const EVENT_IS_GONE = "This event no longer exists. Go back to Events to see the current list.";
const SOME_FILES_ARE_LEFT =
  "Not all files could be deleted from the storage. Try again in a moment to delete the rest.";
const NOTHING_TO_DELETE =
  "Nothing was deleted. These files are already gone, or their video has changed. Reload the page.";
const TRY_AGAIN = "The database didn't answer. Try again in a moment.";
const VIDEO_IS_GONE = "This video no longer exists. Go back to Events to see the current list.";
const FILES_ARE_GONE = "These files are no longer in this video. Reload the page to see what is.";

type Database = Awaited<ReturnType<typeof createClient>>;

/** "id" is the new event. */
export async function createEvent(form: FormData): Promise<Result> {
  const event = readEvent(form);
  if (event.problem) return { problem: event.problem };
  return asAdmin(async (supabase) => {
    const { data, error } = await supabase
      .from("events")
      .insert(event.values)
      .select("id")
      .single();
    return error ? explain(error) : { id: data.id };
  });
}

export async function updateEvent(id: string, form: FormData): Promise<Result> {
  if (!isId(id)) return { problem: EVENT_IS_GONE };
  const event = readEvent(form);
  if (event.problem) return { problem: event.problem };
  return asAdmin(async (supabase) => {
    const { data, error } = await supabase
      .from("events")
      .update(event.values)
      .eq("id", id)
      .select("id");
    if (error) return explain(error);
    return data.length === 0 ? { problem: EVENT_IS_GONE } : {};
  });
}

/**
 * Deletes everything of an event: its photos, clips and videos in the storage, and all that the database knows about it.
 * An event that is already gone is fine. So after a problem in the middle, doing it again finishes the rest.
 */
export async function deleteEvent(id: string): Promise<Result> {
  if (!isId(id)) return { problem: EVENT_IS_GONE };
  return asAdmin(async (supabase) => {
    try {
      // The files first: if that fails, the event is still there and can be deleted again.
      await deleteEventFiles(id);
      const { error } = await supabase.from("events").delete().eq("id", id);
      if (error) return explain(error);
      forgetStorage();
      deleteLateFiles(() => deleteEventFiles(id));
      return {};
    } catch (error) {
      console.error("The files of an event can't be deleted:", error);
      return { problem: SOME_FILES_ARE_LEFT };
    }
  });
}

/** Makes room in the storage: deletes the photos and clips of approved videos. The finished videos stay. */
export async function deleteUsedUploads(videoIds: string[]): Promise<Result> {
  if (!Array.isArray(videoIds)) return { problem: VIDEO_IS_GONE };
  return asAdmin(async (supabase) => {
    try {
      const deleted = await deleteUsed(supabase, videoIds);
      forgetStorage();
      return deleted === 0 ? { problem: NOTHING_TO_DELETE } : {};
    } catch (error) {
      console.error("Used uploads can't be deleted:", error);
      return { problem: SOME_FILES_ARE_LEFT };
    }
  });
}

export async function createVideo(eventId: string, form: FormData): Promise<Result> {
  if (!isId(eventId)) return { problem: EVENT_IS_GONE };
  const type = text(form, "type");
  const title = text(form, "title");
  const problem = checkVideoType(type) ?? checkVideoTitle(title);
  if (problem) return { problem };
  return asAdmin(async (supabase) => {
    const { error } = await supabase
      .from("videos")
      .insert({ event_id: eventId, type, title: tidy(title) });
    return error ? explain(error) : {};
  });
}

/**
 * Deletes one video: its photos and clips, its finished versions, and all that the database knows about it. The event
 * and its other videos stay. Like deleteEvent, doing it again after a problem finishes the rest.
 */
export async function deleteVideo(eventId: string, videoId: string): Promise<Result> {
  if (typeof eventId !== "string" || !isId(eventId)) return { problem: EVENT_IS_GONE };
  if (typeof videoId !== "string" || !isId(videoId)) return { problem: VIDEO_IS_GONE };
  return asAdmin(async (supabase) => {
    try {
      await deleteVideoFiles(eventId, videoId);
      // Photos and clips belong to the event in the database, so they don't go together with the video.
      const { error: mediaError } = await supabase
        .from("media")
        .delete()
        .eq("event_id", eventId)
        .like("storage_key", `uploads/${eventId}/${videoId}/%`);
      if (mediaError) return explain(mediaError);
      const { error } = await supabase
        .from("videos")
        .delete()
        .match({ id: videoId, event_id: eventId });
      if (error) return explain(error);
      forgetStorage();
      deleteLateFiles(() => deleteVideoFiles(eventId, videoId));
      return {};
    } catch (error) {
      console.error("The files of a video can't be deleted:", error);
      return { problem: SOME_FILES_ARE_LEFT };
    }
  });
}

/** Deletes once more, for a file that arrived in the meantime. The admin doesn't have to wait for that. */
function deleteLateFiles(deleteFiles: () => Promise<void>) {
  after(async () => {
    try {
      await deleteFiles();
    } catch (error) {
      console.error("Files that arrived late can't be deleted:", error);
    }
  });
}

/** Changes the title. The next render shows it. */
export async function renameVideo(videoId: string, form: FormData): Promise<Result> {
  if (typeof videoId !== "string" || !isId(videoId)) return { problem: VIDEO_IS_GONE };
  const title = text(form, "title");
  const problem = checkVideoTitle(title);
  if (problem) return { problem };
  return asAdmin(async (supabase) => {
    const { data, error } = await supabase
      .from("videos")
      .update({ title: tidy(title) })
      .eq("id", videoId)
      .select("id");
    if (error) return explain(error);
    return data.length === 0 ? { problem: VIDEO_IS_GONE } : {};
  });
}

/**
 * Saves which part of a clip a video uses, and if the clip's own sound is heard. Only this video changes: the file in
 * the storage stays whole, so the admin can always go back.
 */
export async function editClip(videoId: string, clipId: string, form: FormData): Promise<Result> {
  if (typeof videoId !== "string" || !isId(videoId)) return { problem: VIDEO_IS_GONE };
  if (typeof clipId !== "string" || !isId(clipId)) return { problem: FILES_ARE_GONE };
  return asAdmin(async (supabase) => {
    const thisClip = { video_id: videoId, media_id: clipId };
    const { data, error } = await supabase
      .from("video_media")
      .select("media(kind, duration_seconds, created_at, status)")
      .match(thisClip)
      .maybeSingle();
    if (error) return explain(error);
    const clip = data?.media as unknown as ClipRow | undefined;
    if (!clip || clip.kind !== "clip" || isGone(clip)) return { problem: FILES_ARE_GONE };

    const { trim, problem } = readTrim(
      text(form, "start"),
      text(form, "end"),
      Number(clip.duration_seconds),
    );
    if (problem) return { problem };
    const { error: changeError } = await supabase
      .from("video_media")
      .update({
        trim_start: trim?.start ?? null,
        trim_end: trim?.end ?? null,
        is_muted: text(form, "sound") !== "on",
      })
      .match(thisClip);
    return changeError ? explain(changeError) : {};
  });
}

/**
 * The review screen: takes photos and clips out of a video, or puts them back. The files themselves stay in the storage.
 * Doing this twice is harmless.
 */
export async function setRemoved(
  videoId: string,
  mediaIds: string[],
  isRemoved: boolean,
): Promise<Result> {
  // The types above are only a promise of our own screen. Another request can send anything.
  if (typeof videoId !== "string" || !isId(videoId)) return { problem: FILES_ARE_GONE };
  if (!Array.isArray(mediaIds) || typeof isRemoved !== "boolean") {
    return { problem: FILES_ARE_GONE };
  }
  const chosen = new Set(mediaIds);

  const result = await asAdmin(async (supabase) => {
    const { data: video, error } = await supabase
      .from("videos")
      .select("type, event_id, video_media(media_id, is_removed, media(kind, created_at, status))")
      .eq("id", videoId)
      .maybeSingle();
    if (error) return explain(error);
    const all = (video?.video_media ?? []) as unknown as VideoFile[];
    const files = all.filter(({ media }) => !isGone(media));
    const changing = files.filter(({ media_id }) => chosen.has(media_id));
    if (!video || changing.length === 0) return { problem: FILES_ARE_GONE };

    if (!isRemoved) {
      const used = files.filter((file) => !file.is_removed || chosen.has(file.media_id));
      const problem = explainTooMany(video.type, used);
      if (problem) return { problem };
    }
    // One request for all of them, so either all are changed or none.
    const { error: changeError } = await supabase.from("video_media").upsert(
      changing.map(({ media_id }) => ({
        video_id: videoId,
        media_id,
        event_id: video.event_id,
        is_removed: isRemoved,
      })),
      { onConflict: "video_id,media_id" },
    );
    return changeError ? explain(changeError) : {};
  });
  return result.problem === NO_ANSWER ? { problem: TRY_AGAIN } : result;
}

/** Puts a video into the queue of the render laptop. */
export async function startRender(videoId: string, form: FormData): Promise<Result> {
  if (typeof videoId !== "string" || !isId(videoId)) return { problem: VIDEO_IS_GONE };
  const quality = text(form, "quality");
  const music = text(form, "music");
  const problem = checkQuality(quality) ?? checkMusic(music);
  if (problem) return { problem };
  return asAdmin((supabase) => addRender(supabase, videoId, { quality, music }));
}

/**
 * Starts the newest render of a video again with the same music: one that failed as it was, or with "asFinal" a
 * preview that is fine, now in full quality. If today's free downloads are probably not enough, it asks first. The page
 * "Start render" shows that before its button. "isSure" is the answer to the question.
 */
export async function repeatRender(
  videoId: string,
  asFinal: boolean,
  isSure: boolean,
): Promise<Result> {
  if (typeof videoId !== "string" || !isId(videoId)) return { problem: VIDEO_IS_GONE };
  return asAdmin(async (supabase) => {
    const { data: job, error } = await supabase
      .from("jobs")
      .select("status, quality, music")
      .eq("video_id", videoId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return explain(error);
    if (!job) return { problem: VIDEO_IS_GONE };
    if (job.status === "done" && !(asFinal === true && job.quality === "preview")) {
      return { problem: "This video is already done. Reload the page to see it." };
    }
    const quality = asFinal === true ? "final" : job.quality;
    return addRender(supabase, videoId, { quality, music: job.music }, isSure !== true);
  });
}

/**
 * Allows the download of one finished video. It names the render and not only the video, so nobody can approve a
 * newer one that they haven't watched. Older final versions of the video are then deleted. Doing this twice is harmless.
 */
export async function approveVideo(videoId: string, renderId: string): Promise<Result> {
  if (typeof videoId !== "string" || !isId(videoId)) return { problem: VIDEO_IS_GONE };
  if (typeof renderId !== "string" || !isId(renderId)) return { problem: VIDEO_IS_GONE };
  return asAdmin(async (supabase) => {
    const { data, error } = await supabase
      .from("jobs")
      .update({ approved_at: "now" }) // The database replaces this by its own time.
      .match({ id: renderId, video_id: videoId, status: "done", quality: "final" })
      .select("created_at");
    if (error) {
      console.error("The database refused an approval:", error.code, error.message);
      return { problem: TRY_AGAIN };
    }
    if (data.length === 0) return { problem: VIDEO_IS_GONE };
    try {
      await deleteOlderVersions(supabase, videoId, data[0].created_at);
      forgetStorage();
    } catch (error) {
      // The approval itself worked. What is left is deleted with the next approval, or with the event.
      console.error("Older versions of a video can't be deleted:", error);
    }
    return {};
  });
}

/** Deletes the final videos that were made before this moment, also approved ones. Previews go after 30 days. */
async function deleteOlderVersions(supabase: Database, videoId: string, before: string) {
  const { data, error } = await supabase
    .from("jobs")
    .select("id, result_key")
    .match({ video_id: videoId, status: "done", quality: "final" })
    .lt("created_at", before);
  if (error) throw new Error(error.message);
  for (const { id, result_key } of data) {
    // The file first: without its row, nobody would know that it is still there.
    // Without the ending, this also means its small picture.
    if (result_key) await deleteFolder(result_key.replace(/\.mp4$/, ""));
    const { error: rowError } = await supabase.from("jobs").delete().eq("id", id);
    if (rowError) throw new Error(rowError.message);
  }
}

async function addRender(
  supabase: Database,
  videoId: string,
  choices: { quality: string; music: string },
  asksFirst = false,
): Promise<Result> {
  const { data: video, error } = await supabase
    .from("videos")
    .select(
      "type, video_media(is_removed, trim_start, trim_end, media(kind, duration_seconds, created_at, status))",
    )
    .eq("id", videoId)
    .maybeSingle();
  if (error) return explain(error);
  if (!video) return { problem: VIDEO_IS_GONE };
  const files = (video.video_media as unknown as RenderFile[]).filter(
    ({ is_removed, media }) => !is_removed && !isGone(media),
  );
  if (files.length === 0) {
    const what = video.type === "reel" ? "a clip" : "photos or clips";
    return { problem: `This video is still empty. Go back and add ${what} first.` };
  }
  const clips = files
    .filter(({ media }) => media.kind === "clip")
    .map(({ trim_start, trim_end, media }) => ({
      seconds: Number(media.duration_seconds),
      trim: trim_end ? { start: Number(trim_start), end: Number(trim_end) } : undefined,
    }));
  const seconds = usedSeconds(clips);
  const problem =
    video.type === "reel"
      ? explainReelLength(seconds)
      : explainTooLittle(files.length - clips.length, seconds);
  if (problem) return { problem };
  const downloads = asksFirst ? await checkDownloads(videoId) : undefined;
  if (downloads && downloads.tone !== "info") return { question: downloads.text };

  const { error: jobError } = await supabase.from("jobs").insert({ video_id: videoId, ...choices });
  // 23505: the database allows only one unfinished render for each video
  if (jobError?.code === "23505") {
    return { problem: "This video is already waiting or being rendered. Let that finish first." };
  }
  return jobError ? explain(jobError) : {};
}

type ClipRow = { kind: string; duration_seconds: number; created_at: string; status: string };
type VideoFile = {
  media_id: string;
  is_removed: boolean;
  media: { kind: "photo" | "clip"; created_at: string; status: string };
};

/** What the check before a render needs to know */
type RenderFile = {
  is_removed: boolean;
  trim_start: number | null;
  trim_end: number | null;
  media: { kind: string; duration_seconds: number | null; created_at: string; status: string };
};

function explainTooMany(type: VideoType, files: VideoFile[]) {
  const clips = files.filter(({ media }) => media.kind === "clip").length;
  if (clips > MAX_CLIPS[type]) return explainTooManyClips(type);
  if (files.length - clips > MAX_PHOTOS) return TOO_MANY_PHOTOS;
}

/** Does the work only if the admin is logged in. Otherwise gives back a message. */
async function asAdmin(work: (supabase: Database) => Promise<Result>): Promise<Result> {
  let problem;
  try {
    problem = await explainIfNotAdmin();
  } catch (error) {
    console.error(error);
    problem = NO_ANSWER;
  }
  return problem ? { problem } : work(await createClient());
}

function readEvent(form: FormData) {
  const name = text(form, "name");
  const day = text(form, "day");
  const problem = checkEventName(name) ?? checkEventDate(day);
  return { problem, values: { name: tidy(name), event_date: day } };
}

function text(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function explain(error: { code: string; message: string }): Result {
  // 23503: the video belongs to an event that was deleted in the meantime
  if (error.code === "23503") return { problem: EVENT_IS_GONE };
  console.error("The database refused a change:", error.code, error.message);
  return { problem: NO_ANSWER };
}
