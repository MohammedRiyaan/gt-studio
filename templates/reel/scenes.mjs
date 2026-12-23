// Decides what a reel shows and when, and fills in template.html. All times are in seconds.
import { readFileSync } from "node:fs";
import { join } from "node:path";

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

/** Gives back the finished page. "clip" is what prepareClip() returned. */
export function buildReel(manifest, clip) {
  const times = reelTimes(clip.duration);
  const { total, endingStart } = times;
  const words = manifest.title.split(" ");
  const WORDS_START = 1.15;
  const WORD_STEP = 0.07;

  return fill(readFileSync(join(import.meta.dirname, "template.html"), "utf8"), {
    ...times,
    openingEnd: CLIP_START + DOOR_TIME,
    endingLength: round(total - endingStart),

    titleSize: fitTitle(manifest.title, 104),
    // The words appear one after another.
    titleWords: words
      .map((word, i) => `<span class="word" style="animation-delay: ${round(WORDS_START + i * WORD_STEP)}s">${escape(word)}</span>`)
      .join(" "),
    date: manifest.date,
    dateIn: round(WORDS_START + words.length * WORD_STEP + 0.1),

    // While the title is shown, the doorway shows the middle of the clip, not its top edge.
    pictureRest: clip.layout === "fit" ? -clip.top + 40 : -600,

    ...label(manifest, clip, endingStart),
    credit: manifest.music.credit ? `Music: ${escape(manifest.music.credit)}` : "",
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

/** The largest font size, up to "max", at which the text fits in "lines" lines of "width" pixels. */
function fitText(text, width, lines, max) {
  // Rough letter widths of Source Serif 4, compared to the font size. A little wide on purpose.
  const measure = (part) =>
    [...part].reduce((sum, letter) => sum + (/[mwMW@%&]/.test(letter) ? 0.9 : /[A-Z0-9]/.test(letter) ? 0.7 : 0.55), 0);

  for (let size = max; size > 40; size -= 2) {
    let used = 1;
    let line = 0;
    let fits = true;
    for (const word of text.split(" ")) {
      const wordWidth = measure(word) * size;
      if (wordWidth > width) fits = false;
      if (line > 0 && line + wordWidth + 0.25 * size > width) {
        used += 1;
        line = wordWidth;
      } else {
        line += wordWidth + (line > 0 ? 0.25 * size : 0);
      }
    }
    if (fits && used <= lines) return size;
  }
  return 40;
}

/** Puts the values into the {{name}} places of the template. */
function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (values[name] === undefined) throw new Error(`The template needs a value for "${name}".`);
    return String(values[name]);
  });
}

/** Makes text safe to put in a page: a title with "&" or "<" must show as typed. */
function escape(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Avoids numbers like 12.600000000000001. */
function round(seconds) {
  return Math.round(seconds * 1000) / 1000;
}
