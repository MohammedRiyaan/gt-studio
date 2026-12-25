// Prepares everything for a reel: the clip, the sound and the page.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { prepareClip, saveFirstPicture } from "../lib/media.mjs";
import { makeSoundtrack } from "../lib/sound.mjs";
import { buildReel, FRAME, reelTimes } from "./scenes.mjs";

/** Fills the working folder. Gives back the length of the video and one line about what is in it. */
export function makeReel(manifest, work, scale) {
  const { file } = manifest.media[0];
  const clip = prepareClip(file, join(work, "assets/clip.mp4"), FRAME, { scale });
  if (clip.duration < 3) throw new Error(`The clip is only ${clip.duration.toFixed(1)} s long. It must be at least 3 s.`);

  saveFirstPicture(join(work, "assets/clip.mp4"));

  const { total, clipStart, doorTime, endingStart } = reelTimes(clip.duration);
  // The sound is gone when the ending has covered the clip.
  const sound = { file, from: 0, start: clipStart, end: endingStart + doorTime, fade: doorTime };
  const heard = makeSoundtrack(manifest.music, [sound], total, join(work, "assets/sound.wav"));

  writeFileSync(join(work, "index.html"), buildReel(manifest, clip, scale));
  return {
    total,
    summary: `Clip ${clip.duration.toFixed(1)} s. Music: ${manifest.music ? "yes" : "no"}. The clip's own sound: ${heard ? "yes" : "no, it has none or almost none"}.`,
  };
}
