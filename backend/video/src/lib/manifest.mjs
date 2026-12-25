// The manifest is one small JSON file that describes one video:
//
//   {
//     "type": "youtube",                 "reel" or "youtube"
//     "title": "Sports Day",             shown on the title screen
//     "date": "2026-12-20",              the event's date: year-month-day
//     "media": [                         shown in this order. A reel has exactly 1 clip and nothing else
//       { "type": "photo", "file": "a.jpg" },
//       { "type": "clip", "file": "b.mp4", "start": 4, "length": 6 }
//     ],                                 "start" and "length" (seconds) are optional, for YouTube videos only:
//                                        they pick one piece of a clip
//     "music": {                         leave it out for a video without music
//       "file": "track.mp3",
//       "start": 0,                      optional: skip this many seconds of the track
//       "repeatFrom": 15.36,             optional: a video longer than the track jumps from "repeatTo" back to
//       "repeatTo": 215.04,              "repeatFrom". Without them, the whole track repeats
//       "credit": "Song by Artist"       optional: shown small on the ending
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

  need(["reel", "youtube"].includes(manifest.type), `"type" must be "reel" or "youtube".`);

  const title = String(manifest.title ?? "").trim().replace(/\s+/g, " ");
  need(title, `"title" is empty.`);
  need(title.length <= MAX_TITLE, `"title" has ${title.length} characters. The limit is ${MAX_TITLE}.`);
  const longWord = title.split(" ").find((word) => word.length > MAX_WORD);
  need(!longWord, `the word "${longWord}" in the title is too long. The limit is ${MAX_WORD} letters.`);

  const media = Array.isArray(manifest.media) ? manifest.media : [];
  if (manifest.type === "reel") {
    need(media.length === 1 && media[0].type === "clip", `a reel needs exactly 1 clip in "media".`);
  } else {
    need(media.length > 0, `"media" is empty.`);
  }

  const music = manifest.music ?? {};
  const seconds = (value, what) => {
    need(value === undefined || (Number.isFinite(value) && value >= 0), `${what} must be a number of seconds, 0 or more.`);
    return value;
  };
  const musicStart = seconds(music.start, `music "start"`) ?? 0;
  const repeatFrom = seconds(music.repeatFrom, `music "repeatFrom"`) ?? musicStart;
  const repeatTo = seconds(music.repeatTo, `music "repeatTo"`);
  need(repeatTo === undefined || repeatTo > Math.max(musicStart, repeatFrom), `music "repeatTo" must come after "start" and "repeatFrom".`);
  const credit = String(music.credit ?? "").trim();
  need(credit.length <= MAX_CREDIT, `music "credit" is longer than ${MAX_CREDIT} characters.`);

  return {
    type: manifest.type,
    title,
    date: formatDate(manifest.date, need),
    media: media.map((item, i) => {
      const name = manifest.type === "reel" ? "The clip" : `Number ${i + 1} in "media"`;
      need(item?.type === "photo" || item?.type === "clip", `${name} must have the type "photo" or "clip".`);
      const file = findFile(item.file, name);
      if (item.type === "photo" || manifest.type === "reel") return { type: item.type, file };
      return { type: "clip", file, start: seconds(item.start, `"start" of number ${i + 1}`) ?? 0, length: seconds(item.length, `"length" of number ${i + 1}`) };
    }),
    music: manifest.music ? { file: findFile(music.file, "The music"), start: musicStart, repeatFrom, repeatTo, credit } : null,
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
