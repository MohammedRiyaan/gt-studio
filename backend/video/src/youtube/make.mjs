// Prepares everything for a YouTube video: the photos and clips, the sound and the page.
import { writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { prepareBackground, prepareClip, preparePhoto, probeClip, probePhoto, saveFirstPicture } from "../lib/media.mjs";
import { makeSoundtrack } from "../lib/sound.mjs";
import { buildPage } from "./page.mjs";
import { FADE, FRAME, planVideo } from "./plan.mjs";

const SHORTEST_CLIP = 2;

/** Fills the working folder. Gives back the length of the video and one line about what is in it. */
export function makeYoutube(manifest, work, scale) {
  const plan = planVideo(manifest.media.map(probe));

  // Photos and clips are made in exactly the size they are shown at.
  const assets = join(work, "assets");
  const sounds = [];
  plan.scenes.forEach(({ start, end, layout, pictures }, i) => {
    pictures.forEach((picture, j) => {
      const { type, file, box } = picture;
      picture.name = `scene-${i}-${j}.${type === "clip" ? "mp4" : "jpg"}`;
      const output = join(assets, picture.name);
      if (type === "clip") {
        prepareClip(file, output, box, { start: picture.start, length: end - start, scale });
        if (i === 0) saveFirstPicture(output);
        sounds.push({ file, from: picture.start, start, end, fade: FADE });
      } else {
        preparePhoto(file, output, box, scale);
      }
    });
    const needsBackground = layout !== "full" && pictures.some((picture) => picture.box.width < FRAME.width);
    if (needsBackground) {
      const photo = pictures.find((picture) => picture.type === "photo");
      prepareBackground(photo.file, join(assets, `scene-${i}-back.jpg`), FRAME, scale);
    }
  });

  const heard = makeSoundtrack(manifest.music, sounds, plan.total, join(assets, "sound.wav"));
  writeFileSync(join(work, "index.html"), buildPage(manifest, plan, scale));

  const count = (type) => manifest.media.filter((item) => item.type === type).length;
  return {
    total: plan.total,
    summary: `${count("photo")} photos and ${count("clip")} clips in ${plan.scenes.length} scenes. Music: ${manifest.music ? "yes" : "no"}. ${heard} clips are heard.`,
  };
}

/** Adds the size of a photo or clip, and how much of the clip can be used. */
function probe(item) {
  if (item.type === "photo") return { ...item, ...probePhoto(item.file) };
  const clip = probeClip(item.file);
  const left = clip.duration - item.start;
  const duration = Math.min(left, item.length ?? left);
  if (duration < SHORTEST_CLIP) {
    throw new Error(`Only ${Math.max(0, duration).toFixed(1)} s of the clip ${basename(item.file)} can be used. It must be at least ${SHORTEST_CLIP} s.`);
  }
  return { ...item, width: clip.width, height: clip.height, duration };
}
