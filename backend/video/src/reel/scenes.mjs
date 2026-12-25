// Decides what a reel shows and when, and fills in template.html. All times are in seconds.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { escape, fill, fitText, round, titleWords } from "../lib/page.mjs";

export const FRAME = { width: 1080, height: 1920 };

const CLIP_START = 3.2; //    logo and title come first
const DOOR_TIME = 0.7; //     how long a doorway takes to rise
const AFTER_CLIP = 2.6; //    how long the ending stays after the clip is over

/** When things happen. The clip decides the length: a reel is always 5.8 seconds longer than its clip. */
export function reelTimes(clipLength) {
  return {
    total: round(CLIP_START + clipLength + AFTER_CLIP),
    clipStart: CLIP_START,
    clipLength,
    doorTime: DOOR_TIME,
    // The navy doorway must cover the clip just before the clip runs out.
    endingStart: round(CLIP_START + clipLength - DOOR_TIME - 0.1),
  };
}

/** Gives back the finished page. "clip" is what prepareClip() returned. "scale" is 1, or less for a small preview. */
export function buildReel(manifest, clip, scale) {
  const times = reelTimes(clip.duration);
  const { total, endingStart } = times;
  const title = titleWords(manifest.title, 1.15);

  return fill(readFileSync(join(import.meta.dirname, "template.html"), "utf8"), {
    ...times,
    scale,
    outWidth: Math.round(FRAME.width * scale),
    outHeight: Math.round(FRAME.height * scale),
    openingEnd: CLIP_START + DOOR_TIME,
    endingLength: round(total - endingStart),

    titleSize: fitTitle(manifest.title, 104),
    titleWords: title.html,
    date: manifest.date,
    dateIn: round(title.end + 0.1),

    // While the title is shown, the doorway shows the middle of the clip, not its top edge.
    pictureStart: 1360 + (clip.layout === "fit" ? -clip.top + 40 : -600),

    ...label(manifest, clip, endingStart),
    credit: manifest.music?.credit ? `Music: ${escape(manifest.music.credit)}` : "",
  });
}

/** A sideways clip leaves free space above it. The title goes there, if there is enough room. */
function label(manifest, clip, endingStart) {
  const SAFE_TOP = 288; // phone apps cover everything above this line
  const GAP = 48;
  const room = clip.top - GAP - SAFE_TOP;
  if (clip.layout !== "fit" || room < 180) return { label: "", labelBottom: 0, labelSize: 0 };

  const start = CLIP_START + DOOR_TIME;
  return {
    labelBottom: FRAME.height - clip.top + GAP,
    labelSize: Math.min(fitTitle(manifest.title, 72), Math.floor(room / 3 / 1.12)),
    label: `<div id="label" class="clip layer" style="z-index: 3" data-start="${start}" data-duration="${round(endingStart + DOOR_TIME - start)}" data-track-index="3">
        <p id="label-text" class="text serif">${escape(manifest.title)}</p>
      </div>`,
  };
}

/** Two lines look better than three, unless the letters would become too small. */
function fitTitle(title, max) {
  const two = fitText(title, 696, 2, max);
  return two >= 60 ? two : fitText(title, 696, 3, max);
}
