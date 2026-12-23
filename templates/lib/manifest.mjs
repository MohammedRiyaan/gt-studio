// The manifest is one small JSON file that describes one video:
//
//   {
//     "type": "reel",                                   "reel" ("youtube" comes on Day 5)
//     "title": "Sports Day",                            shown on the title screen
//     "date": "2026-12-20",                             the event's date: year-month-day
//     "media": [{ "type": "clip", "file": "a.mp4" }],   a reel has exactly 1 clip
//     "music": {
//       "file": "track.mp3",
//       "start": 0,                                     optional: skip this many seconds of the track
//       "credit": "Song by Artist"                      optional: shown small on the ending
//     }
//   }
//
// File names are looked up from the folder the manifest is in.
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const MAX_TITLE = 60;
const MAX_WORD = 18; // a longer word would not fit on one line
const MAX_CREDIT = 80;

/** Reads a manifest and checks it. Throws an Error with a readable reason if something is wrong. */
export function readManifest(manifestPath) {
  const path = resolve(manifestPath);
  if (!existsSync(path)) throw new Error(`The manifest was not found: ${path}`);

  let manifest;
  try {
    // Some Windows programs put an invisible mark (BOM) at the start of a file. Remove it.
    manifest = JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new Error(`The manifest is not valid JSON: ${error.message}`);
  }

  const need = (ok, message) => {
    if (!ok) throw new Error(`Manifest problem: ${message}`);
  };
  const findFile = (file, what) => {
    need(typeof file === "string" && file, `${what} has no "file".`);
    const fullPath = resolve(dirname(path), file);
    need(existsSync(fullPath), `${what} was not found: ${fullPath}`);
    return fullPath;
  };

  need(manifest.type === "reel", `"type" must be "reel". YouTube videos come on Day 5.`);

  const title = String(manifest.title ?? "").trim().replace(/\s+/g, " ");
  need(title, `"title" is empty.`);
  need(title.length <= MAX_TITLE, `"title" has ${title.length} characters. The limit is ${MAX_TITLE}.`);
  const longWord = title.split(" ").find((word) => word.length > MAX_WORD);
  need(!longWord, `the word "${longWord}" in the title is too long. The limit is ${MAX_WORD} letters.`);

  const media = Array.isArray(manifest.media) ? manifest.media : [];
  need(media.length === 1 && media[0].type === "clip", "a reel needs exactly 1 clip in \"media\".");

  const music = manifest.music ?? {};
  const musicStart = music.start ?? 0;
  need(Number.isFinite(musicStart) && musicStart >= 0, `music "start" must be a number of seconds, 0 or more.`);
  const credit = String(music.credit ?? "").trim();
  need(credit.length <= MAX_CREDIT, `music "credit" is longer than ${MAX_CREDIT} characters.`);

  return {
    type: manifest.type,
    title,
    date: formatDate(manifest.date, need),
    media: [{ type: "clip", file: findFile(media[0].file, "The clip") }],
    music: { file: findFile(music.file, "The music"), start: musicStart, credit },
  };
}

/** "2026-12-20" becomes "20 December 2026". UTC on both sides, so the day can never shift. */
function formatDate(text, need) {
  const date = new Date(`${text}T00:00:00Z`);
  // The second check catches dates that don't exist, such as 30 February.
  const isReal = !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
  need(/^\d{4}-\d{2}-\d{2}$/.test(text) && isReal, `"date" must be a real date like "2026-12-20".`);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
