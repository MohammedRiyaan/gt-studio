import { formatLength } from "./clip-rules";
import type { VideoType } from "./event-rules";

// What the admin can choose when starting a render. The form uses these rules to show an error right away,
// and the server uses them again, because a request can also be sent without our form.

export type Quality = "preview" | "final";
export const QUALITY_NAMES: Record<Quality, string> = { preview: "Preview", final: "Final video" };

/** How long a render usually takes: from the renders on our laptop in December 2026. A slower laptop needs other words. */
export const USUAL_TIME: Record<VideoType, Record<Quality, string>> = {
  reel: { preview: "about a minute", final: "1 to 3 minutes" },
  youtube: { preview: "3 to 15 minutes", final: "5 to 20 minutes" },
};

/** The short names are saved with the render. backend/worker/src/pipeline.py has the file for each of them. */
export const MUSIC_NAMES = {
  "fresh-lift": "Fresh Lift: bright and modern",
  carefree: "Carefree: cheerful ukulele",
  "life-of-riley": "Life of Riley: happy and light",
  inspired: "Inspired: hopeful guitar",
  dreamer: "Dreamer: gentle piano",
  wholesome: "Wholesome: warm cello and marimba",
  none: "No music, only the clips' own sound",
};

/** The music is free, but its licence asks for this line wherever a video is posted. */
export const MUSIC_CREDITS: Record<string, string | undefined> = {
  "fresh-lift": "Music: Fresh Lift by Shane Ivers - https://www.silvermansound.com",
  carefree: byKevinMacLeod("Carefree"),
  "life-of-riley": byKevinMacLeod("Life of Riley"),
  inspired: byKevinMacLeod("Inspired"),
  dreamer: byKevinMacLeod("Dreamer"),
  wholesome: byKevinMacLeod("Wholesome"),
};

function byKevinMacLeod(title: string) {
  return `Music: "${title}" by Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 - https://creativecommons.org/licenses/by/4.0/`;
}

/** The database uses the same words. */
export type RenderStatus = "queued" | "rendering" | "done" | "failed";

/** Files that are still on their way would be missing in the video. */
export const STILL_UPLOADING = "Photos or clips are still uploading. Wait until they have arrived.";

// The render laptop decides how long each photo and clip is shown (backend/video/src/youtube/plan.mjs). These are its
// limits. They are enough to say right away what can never work, instead of after downloading everything.
const SHORTEST_VIDEO = 120; // seconds
const OPENING_AND_ENDING = 10;
const LONGEST_PHOTO = 8;

/** Says that there is too little for a YouTube video. Undefined if it can work. */
export function explainTooLittle(photos: number, clipSeconds: number) {
  const longest = OPENING_AND_ENDING + photos * LONGEST_PHOTO + clipSeconds;
  if (longest >= SHORTEST_VIDEO) return;
  return `A YouTube video lasts at least ${formatLength(SHORTEST_VIDEO)}, and these photos and clips fill only ${formatLength(longest)} of it. Add more of them first.`;
}

export function checkQuality(quality: string) {
  if (!Object.hasOwn(QUALITY_NAMES, quality)) return "Choose Preview or Final video.";
}

export function checkMusic(music: string) {
  if (!Object.hasOwn(MUSIC_NAMES, music)) return "Choose the music from the list.";
}
