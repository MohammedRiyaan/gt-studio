// Decides what a reel shows and when, and fills in template.html. All times are in seconds.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { escape, fill, fitText, round, titleWords } from "../lib/page.mjs";

export const FRAME = { width: 1080, height: 1920 };

const CLIP_START = 3.2; //    logo and title come first
const DOOR_TIME = 0.7; //     how long a doorway takes to rise
const AFTER_CLIP = 2.6; //    how long the ending stays after the clip is over

/** When things happen. The clips decide the length: a reel with one clip is always 5.8 seconds longer than its clip. */
export function reelTimes(lengths) {
  const starts = [];
  let next = CLIP_START;
  for (const length of lengths) {
    starts.push(next);
    // The next doorway must cover a clip just before the clip runs out.
    next = round(next + length - DOOR_TIME - 0.1);
  }
  return {
    starts,
    doorTime: DOOR_TIME,
    endingStart: next,
    total: round(starts.at(-1) + lengths.at(-1) + AFTER_CLIP),
  };
}

/**
 * Gives back the finished page. "clips" are what prepareClip() returned, with their file names. "times" comes from
 * reelTimes(). "scale" is 1, or less for a small preview.
 */
export function buildReel(manifest, clips, times, scale) {
  const { starts, doorTime, total, endingStart } = times;
  const first = clips[0];
  const title = titleWords(manifest.title, 1.15);

  return fill(readFileSync(join(import.meta.dirname, "template.html"), "utf8"), {
    total,
    doorTime,
    endingStart,
    clipStart: CLIP_START,
    clipLength: first.duration,
    nextClips: clips.slice(1).map((clip, i) => nextClip(clip, i + 1, starts[i + 1])).join("\n"),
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
    pictureStart: 1360 + (first.layout === "fit" ? -first.top + 40 : -600),

    ...label(manifest, clips, endingStart),
    credit: manifest.music?.credit ? `Music: ${escape(manifest.music.credit)}` : "",
  });
}

/** Every clip after the first one rises over the one before it, through the same doorway. */
function nextClip({ name, duration }, i, start) {
  const delay = `style="animation-delay: ${start}s"`;
  return `        <div class="door next-door" ${delay} data-layout-allow-overflow>
          <div class="opening">
            <div class="next-picture" ${delay}>
              <video id="clip-${i}" class="clip" src="assets/${name}" muted playsinline
                data-start="${start}" data-duration="${duration}" data-track-index="${i % 2 ? 4 : 1}"></video>
            </div>
          </div>
          <svg class="edge" viewBox="0 0 1080 130"><path d="M0 92C216 108 427 81 540 8C653 81 864 108 1080 92" /></svg>
        </div>`;
}

/**
 * A sideways clip leaves free space above it. The title goes there, if there is enough room. It stays during the whole
 * reel, so every clip must have that space.
 */
function label(manifest, clips, endingStart) {
  const SAFE_TOP = 288; // phone apps cover everything above this line
  const GAP = 48;
  const top = Math.min(...clips.map((clip) => (clip.layout === "fit" ? clip.top : 0)));
  const room = top - GAP - SAFE_TOP;
  if (room < 180) return { label: "", labelBottom: 0, labelSize: 0 };

  const start = CLIP_START + DOOR_TIME;
  return {
    labelBottom: FRAME.height - top + GAP,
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
