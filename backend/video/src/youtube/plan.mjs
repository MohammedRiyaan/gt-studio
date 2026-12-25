// Decides what a YouTube video shows, where, and for how long. All times are in seconds, all sizes in pixels.
import { chooseLayout } from "../lib/media.mjs";
import { round } from "../lib/page.mjs";

export const FRAME = { width: 1920, height: 1080 };
export const FADE = 0.5; //  how long a scene takes to appear over the one before
export const DOOR = 0.7; //  how long a doorway takes to rise

const SHORTEST = 120;
const LONGEST = 300;
const OPENING = 4; //        logo and title
const ENDING = 6; //         the school's name
const DOOR_EVERY = 6; //     every 6th scene arrives through a doorway, the others fade in

// How long a scene may last: at least, normally, at most
const ONE_PHOTO = [3, 4.5, 8];
const EXTRA_PHOTO = [0.8, 1.5, 2]; // added for each further photo in the same scene
const CLIP = [4, 10]; //       a clip is shown whole if possible, but not longer than 10 s unless the video needs it

const AREA = { width: 1760, height: 960 }; // pictures that don't fill the frame stay inside this
const GAP = 24;
const SMALLEST_ROW = 800; //   lower pictures would look lost
const SMALLEST_STACK = 640;

/**
 * "items" are the manifest's media with their width and height, and the length of each clip.
 * Gives back { scenes, endingStart, endingLength, total }.
 */
export function planVideo(items) {
  // Few photos: show them one by one if needed, so they fill 2 minutes. Many photos: put more of them in one scene.
  const fewPhotos = items.filter((item) => item.type === "photo").length < 12;
  const groupings = fewPhotos ? ["rows", "single", "some", "most"] : ["some", "most", "rows", "single"];
  const [shortest, longest] = [SHORTEST - OPENING - ENDING, LONGEST - OPENING - ENDING];

  const tries = groupings.map((grouping) => {
    const scenes = arrange(items, grouping);
    return { scenes, least: sum(scenes, 0), most: sum(scenes, 2) };
  });
  const best = tries.find(({ least, most }) => least <= longest && most >= shortest);
  if (!best) {
    const most = Math.max(...tries.map((one) => one.most)) + OPENING + ENDING;
    if (most < SHORTEST) {
      throw new Error(`There is too little media for a YouTube video: it fills ${Math.floor(most)} s, and the video must last at least 2 minutes. Add photos or clips.`);
    }
    const least = Math.min(...tries.map((one) => one.least)) + OPENING + ENDING;
    throw new Error(`There is too much media for a YouTube video: even shown quickly it lasts ${Math.ceil(least)} s, and the limit is 5 minutes. Use fewer photos or clips.`);
  }

  // Now every scene gets its place in time.
  const { scenes } = best;
  const lengths = shareTime(scenes, shortest, longest);
  let time = OPENING;
  scenes.forEach((scene, i) => {
    scene.start = round(time);
    time += lengths[i];
    // A doorway needs a scene before it and some scenes after it, or it comes too close to the opening or the ending.
    scene.arrives = i === 0 ? "first" : i % DOOR_EVERY === 0 && i < scenes.length - 2 ? "door" : "fade";
  });
  scenes.forEach((scene, i) => {
    const next = scenes[i + 1];
    // A scene stays until the next one has covered it.
    scene.end = next ? round(next.start + (next.arrives === "door" ? DOOR : FADE)) : round(time + DOOR);
  });
  return { scenes, endingStart: round(time), endingLength: ENDING, total: round(time + ENDING) };
}

const sum = (scenes, which) => scenes.reduce((total, scene) => total + scene.lengths[which], 0);

/** Starts from the normal lengths. If the video would be too short or too long, all scenes grow or shrink together. */
function shareTime(scenes, shortest, longest) {
  const normal = sum(scenes, 1);
  const [other, target, toTenth] = normal < shortest ? [2, shortest, Math.ceil] : [0, longest, Math.floor];
  const isFine = normal >= shortest && normal <= longest;
  const part = isFine ? 0 : (target - normal) / (sum(scenes, other) - normal);
  // All times are whole tenths of a second: that is exactly 3 frames, so nothing falls between two frames.
  return scenes.map(({ lengths }) => toTenth(round((lengths[1] + part * (lengths[other] - lengths[1])) * 10)) / 10);
}

// ---------- Which pictures share a scene ----------

/**
 * Puts the media into scenes, in the manifest's order. The four layouts:
 *   full    one picture that fills the frame
 *   framed  one picture of another shape, shown whole on a blurred copy of itself
 *   row     two or three pictures side by side, at least one of them upright
 *   stack   one large photo with two small ones beside it
 * "grouping" says how often pictures share a scene: "single" never, "rows" only rows,
 * "some" rows and now and then a stack, "most" as often as possible.
 */
function arrange(items, grouping) {
  const scenes = [];
  let sinceStack = 1;
  for (let i = 0; i < items.length; ) {
    const row = grouping !== "single" && (findRow(items.slice(i, i + 3)) ?? findRow(items.slice(i, i + 2)));
    const mayStack = grouping === "most" || (grouping === "some" && sinceStack >= 2);
    const scene = row || (mayStack && findStack(items.slice(i, i + 3))) || single(items[i]);
    sinceStack = scene.layout === "stack" ? 0 : sinceStack + 1;
    scene.lengths = sceneLengths(scene.pictures);
    scenes.push(scene);
    i += scene.pictures.length;
  }
  return scenes;
}

function sceneLengths(pictures) {
  const extra = pictures.length - 1;
  const clip = pictures.find((picture) => picture.type === "clip");
  if (!clip) return ONE_PHOTO.map((seconds, i) => seconds + extra * EXTRA_PHOTO[i]);
  // The next scene covers the clip while it still plays, so that time can't be used for the scene itself.
  const whole = Math.floor(round((clip.duration - DOOR) * 10)) / 10;
  return [Math.min(whole, CLIP[0]), Math.min(whole, CLIP[1]), whole];
}

const shape = ({ width, height }) => width / height;

function single(item) {
  if (chooseLayout(item, FRAME) === "fill") return { layout: "full", pictures: [{ ...item, box: { left: 0, top: 0, ...FRAME } }] };
  // A clip is prepared together with its blurred copy, so it always fills the frame.
  if (item.type === "clip") return { layout: "framed", pictures: [{ ...item, box: { left: 0, top: 0, ...FRAME } }] };
  const height = Math.min(AREA.height, AREA.width / shape(item));
  return { layout: "framed", pictures: [{ ...item, box: center(height * shape(item), height) }] };
}

/** All pictures get the same height. Gives back null if they don't suit a row. */
function findRow(items) {
  const clips = items.filter((item) => item.type === "clip");
  // One clip at most, or two would play and be heard at once. A sideways clip is worth the whole frame.
  if (items.length < 2 || clips.length > 1 || clips.some((clip) => shape(clip) >= 1)) return null;
  const upright = items.filter((item) => shape(item) < 1).length;
  if (items.length === 3 ? upright < 3 : upright < 1) return null;

  const gaps = GAP * (items.length - 1);
  const height = Math.min(AREA.height, (AREA.width - gaps) / items.reduce((total, item) => total + shape(item), 0));
  if (height < SMALLEST_ROW) return null;

  const all = center(items.reduce((total, item) => total + height * shape(item), gaps), height);
  let left = all.left;
  const pictures = items.map((item) => {
    const box = { left, top: all.top, width: height * shape(item), height };
    left += box.width + GAP;
    return { ...item, box };
  });
  return { layout: "row", pictures };
}

/** The first photo is large, the other two stand above each other beside it. */
function findStack(items) {
  if (items.length < 3 || items.some((item) => item.type === "clip" || shape(item) < 1)) return null;
  const [big, upper, lower] = items.map(shape);
  // The small photos together are exactly as high as the large one. "part" is their width compared to that height.
  const part = 1 / (1 / upper + 1 / lower);
  const height = Math.min(AREA.height, (AREA.width - GAP + GAP * part) / (big + part));
  if (height < SMALLEST_STACK) return null;

  const width = (height - GAP) * part;
  const { left, top } = center(height * big + GAP + width, height);
  const right = left + height * big + GAP;
  const boxes = [
    { left, top, width: height * big, height },
    { left: right, top, width, height: width / upper },
    { left: right, top: top + width / upper + GAP, width, height: width / lower },
  ];
  return { layout: "stack", pictures: items.map((item, i) => ({ ...item, box: boxes[i] })) };
}

function center(width, height) {
  return { left: (FRAME.width - width) / 2, top: (FRAME.height - height) / 2, width, height };
}
