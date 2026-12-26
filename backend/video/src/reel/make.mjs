// Prepares everything for a reel: the clips, the sound and the page.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { prepareClip, saveFirstPicture } from "../lib/media.mjs";
import { makeSoundtrack } from "../lib/sound.mjs";
import { buildReel, FRAME, reelTimes } from "./scenes.mjs";

/** Fills the working folder. Gives back the length of the video and one line about what is in it. */
export function makeReel(manifest, work, scale) {
  const clips = manifest.media.map(({ file }, i) => {
    const name = `clip-${i}.mp4`;
    const clip = prepareClip(file, join(work, "assets", name), FRAME, { scale });
    if (clip.duration < 3) throw new Error(`Clip ${i + 1} is only ${clip.duration.toFixed(1)} s long. It must be at least 3 s.`);
    return { ...clip, file, name };
  });
  saveFirstPicture(join(work, "assets", clips[0].name));

  const times = reelTimes(clips.map(({ duration }) => duration));
  // The sound of a clip is gone when the next clip, or the ending, has covered it.
  const sounds = clips.map(({ file }, i) => ({
    file,
    from: 0,
    start: times.starts[i],
    end: (times.starts[i + 1] ?? times.endingStart) + times.doorTime,
    fade: times.doorTime,
  }));
  const heard = makeSoundtrack(manifest.music, sounds, times.total, join(work, "assets/sound.wav"));

  writeFileSync(join(work, "index.html"), buildReel(manifest, clips, times, scale));
  const lengths = clips.map(({ duration }) => duration.toFixed(1)).join(" + ");
  return {
    total: times.total,
    summary: `Clips: ${lengths} s. Music: ${manifest.music ? "yes" : "no"}. Clips with their own sound: ${heard}.`,
  };
}
