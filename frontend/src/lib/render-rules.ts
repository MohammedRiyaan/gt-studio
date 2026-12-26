// What the admin can choose when starting a render. The form uses these rules to show an error right away,
// and the server uses them again, because a request can also be sent without our form.

export type Quality = "preview" | "final";
export const QUALITY_NAMES: Record<Quality, string> = { preview: "Preview", final: "Final video" };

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

export function checkQuality(quality: string) {
  if (!Object.hasOwn(QUALITY_NAMES, quality)) return "Choose Preview or Final video.";
}

export function checkMusic(music: string) {
  if (!Object.hasOwn(MUSIC_NAMES, music)) return "Choose the music from the list.";
}
