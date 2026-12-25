// Writes the page of a YouTube video from its plan. HyperFrames turns that page into the video.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { escape, fill, fitText, round, titleWords } from "../lib/page.mjs";
import { DOOR, FADE, FRAME } from "./plan.mjs";

export function buildPage(manifest, { scenes, endingStart, endingLength, total }, scale) {
  const title = titleWords(manifest.title, 1.15);
  return fill(readFileSync(join(import.meta.dirname, "template.html"), "utf8"), {
    scale,
    outWidth: Math.round(FRAME.width * scale),
    outHeight: Math.round(FRAME.height * scale),
    total,
    fade: FADE,
    door: DOOR,
    firstStart: scenes[0].start,
    openingEnd: round(scenes[0].start + DOOR),
    titleSize: fitTitle(manifest.title),
    titleWords: title.html,
    date: manifest.date,
    dateIn: round(title.end + 0.1),
    scenes: scenes.map(sceneHtml).join("\n"),
    endingStart,
    endingLength,
    endingLayer: scenes.length + 2,
    credit: manifest.music?.credit ? `Music: ${escape(manifest.music.credit)}` : "",
  });
}

/** Two lines look better than three, unless the letters would become too small. */
function fitTitle(title) {
  const two = fitText(title, 1120, 2, 128);
  return two >= 84 ? two : fitText(title, 1120, 3, 104);
}

const EDGE = "M0 92C384 108 759 81 960 8C1161 81 1536 108 1920 92";

/**
 * One scene. The outer layer makes it arrive: by fading in, or through a doorway.
 * HyperFrames wants every clip to have its own time, so clips stand beside the timed group of photos, not inside it.
 */
function sceneHtml(scene, i) {
  const { arrives, start, end, layout, pictures } = scene;
  const clip = pictures.find((picture) => picture.type === "clip");
  const photos = pictures.filter((picture) => picture.type === "photo");
  // The first scene is already seen through the doorway while the title is shown.
  const from = arrives === "first" ? 0 : start;
  const time = (begin) => `data-start="${begin}" data-duration="${round(end - begin)}" data-track-index="${i % 2}"`;

  let inside = "";
  if (photos.length > 0) {
    const images = pictures
      .map((picture, j) =>
        picture.type === "photo"
          ? `<img class="picture${arrives === "first" ? "" : " one-by-one"}" src="assets/${picture.name}" alt="" style="${place(picture.box)} animation-delay: ${round(j * 0.25)}s" />`
          : "",
      )
      .join("");
    inside += `<div id="photos-${i}" class="clip layer" ${time(from)}>
          ${layout === "full" ? "" : `<img class="layer" src="assets/scene-${i}-back.jpg" alt="" />`}
          <div class="layer${clip ? "" : " grow"}" style="animation-duration: ${round(end - from)}s">${images}</div>
        </div>`;
  }
  if (clip) {
    const size = place(clip.box);
    // While the title is shown, the clip's first picture waits in the doorway.
    if (arrives === "first") {
      const still = clip.name.replace(".mp4", ".png");
      inside += `<img id="still" class="clip picture" src="assets/${still}" alt="" style="${size}" data-start="0" data-duration="${start + FADE}" data-track-index="3" />`;
    }
    inside += `<video id="clip-${i}" class="clip picture" src="assets/${clip.name}" muted playsinline style="${size}" ${time(start)}></video>`;
  }

  if (arrives === "fade") {
    return `      <div id="scene-${i}" class="layer appear" style="z-index: ${i + 2}; animation-delay: ${start}s">${inside}</div>`;
  }

  const isFirst = arrives === "first";
  const delay = `style="animation-delay: ${start}s"`;
  return `      <div id="scene-${i}" class="layer" style="z-index: ${i + 2}">
        <div ${isFirst ? `id="first-door" class="door"` : `class="door rise" ${delay}`} data-layout-allow-overflow>
          <div class="opening"><div class="view ${isFirst ? "waiting" : "settle"}" ${delay}>${isFirst ? `<div id="glide">${inside}</div>` : inside}</div></div>
          <svg class="edge" viewBox="0 0 1920 130"><path d="${EDGE}" /></svg>
        </div>
      </div>`;
}

function place({ left, top, width, height }) {
  return `left: ${round(left)}px; top: ${round(top)}px; width: ${round(width)}px; height: ${round(height)}px;`;
}
