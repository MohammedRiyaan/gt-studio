// The sky above "Photos and clips". While files are uploaded, students let them fly like kites: each picture climbs as
// far as it has been sent. Behind them the light comes up with the whole upload.
import { drawActor, drawString, type Spot, type Student } from "./students";
import {
  clamp,
  easeInOut,
  easeOut,
  fitCanvas,
  mix,
  paintClouds,
  paintGlow,
  paintHill,
  paintSky,
  paintStars,
  palette,
  part,
  type Pen,
  scatterStars,
  wantsCalm,
} from "./tools";

/** A file on its way. "sent" is from 0 to 1. */
export type Flight = {
  key: number;
  isClip: boolean;
  preview?: string;
  sent: number;
  isDone: boolean;
};
export type SkyState = {
  /** From 0 to 1, or undefined while nothing is being uploaded */
  progress?: number;
  flights: Flight[];
  /** Everything has arrived, or files are held above the page: everybody is happy */
  isHappy: boolean;
};

const SETTLE = 4; // Seconds until everybody stands still, if nothing happens
const EARLY = 0.3; // How far the dawn is before the first file

type Player = Student & { at: number; arrive: number; fromRight?: boolean };
// at: share of the width. The three with "kite" let the files fly.
const WIDE: Player[] = [
  { at: 0.55, arrive: 1.5, look: 1, tall: 0.92, act: "jump", girl: true },
  { at: 0.63, arrive: 1.2, look: 1, tall: 1, act: "kite", bag: true },
  { at: 0.755, arrive: 1.4, look: 1, tall: 0.88, act: "kite", girl: true },
  { at: 0.88, arrive: 1.1, look: 1, tall: 1, act: "kite", fromRight: true },
  { at: 0.955, arrive: 1.5, look: -1, tall: 0.82, act: "jump", fromRight: true, bag: true },
];
const NARROW: Player[] = [
  { at: 0.17, arrive: 1.2, look: 1, tall: 1, act: "kite", bag: true },
  { at: 0.33, arrive: 1.4, look: 1, tall: 0.84, act: "jump", girl: true },
  { at: 0.5, arrive: 1.3, look: 1, tall: 0.92, act: "kite", girl: true },
  { at: 0.67, arrive: 1.5, look: -1, tall: 0.82, act: "jump", fromRight: true, bag: true },
  { at: 0.8, arrive: 1.1, look: 1, tall: 1, act: "kite", fromRight: true },
];

/** One of the three strings: the file on it, and how high it is (0 in the hand, 1 at the top) */
type Slot = { flight?: Flight; height: number; gone: number; image?: HTMLImageElement };

export function createUploadSky(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext("2d", { alpha: false })!;
  const isCalm = wantsCalm();
  const slots: Slot[] = [0, 1, 2].map(() => ({ height: 0, gone: 0 }));
  const seen = new Set<number>(); // Files that already flew, or fly now
  let state: SkyState = { flights: [], isHappy: false };
  let time = isCalm ? SETTLE : 0;
  let awake = SETTLE; // Until when something moves
  let happySince: number | undefined;
  let dawn = EARLY;
  let before: number | undefined;
  let frame = 0;
  let isOver = false;
  let place = measure();

  function measure() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const isWide = width >= 640;
    const body = isWide ? 62 : 44;
    fitCanvas(canvas, width, height);
    const horizon = height;
    const stars = scatterStars(isWide ? 70 : 40, width, horizon);
    return { width, height, isWide, body, horizon, stars, players: isWide ? WIDE : NARROW };
  }

  const groundAt = (x: number) =>
    place.body * (0.42 + 0.1 * Math.sin((x / place.body) * 0.42 + 0.6));
  const farHillAt = (x: number) =>
    place.body * (0.95 + 0.3 * Math.sin((x / place.body) * 0.3 + 2.4));

  function draw(passed: number) {
    const { width, horizon, isWide, body, stars, players } = place;
    const colors = palette();
    const isUploading = state.progress !== undefined;
    const target = state.isHappy ? 1 : isUploading ? mix(EARLY, 0.92, state.progress!) : EARLY;
    dawn = isCalm ? target : dawn + (target - dawn) * Math.min(1, passed * 2.2);
    // Slows down until everything stands still, but goes on while files are on their way
    const flow =
      Math.min(time, awake) - Math.max(0, SETTLE - Math.max(0, awake - time)) ** 2 / (2 * SETTLE);

    paintSky(pen, colors, width, horizon, dawn);
    if (colors.hasStars) paintStars(pen, stars, horizon, dawn);
    else {
      const unit = isWide ? 26 : 17;
      const spots: [number, number, number][] = [
        [isWide ? 0.5 : 0.9, isWide ? 0.17 : 0.1, 1],
        [isWide ? 0.94 : 0.62, isWide ? 0.3 : 0.26, 0.8],
      ];
      paintClouds(pen, spots, { width, horizon, unit, drift: flow * 0.05, dawn: 0.5 + dawn / 2 });
    }
    const sunX = width * (isWide ? 0.755 : 0.5);
    const up = easeInOut(clamp((dawn - EARLY) / (1 - EARLY)));
    const light = { x: sunX, floor: horizon, strength: 0.35 + up * 0.65 };
    const reach = isWide ? 250 : 170;
    paintGlow(pen, colors.band, { ...light, y: horizon, radius: reach * 2.1, flat: 0.5 });
    paintGlow(pen, colors.halo, {
      ...light,
      y: horizon - body * 0.4 - up * horizon * 0.34,
      radius: reach * (0.55 + up * 0.35),
      strength: up * 0.9,
    });

    paintHill(pen, colors.farHill, width, horizon, farHillAt);
    const cheers = happySince === undefined ? 0 : easeOut(clamp((time - happySince) / 0.35));
    const energy = happySince === undefined ? 0.5 : 1;
    const still = part(awake - time, [0, 1.2]); // 0 when it is time to stand still
    const hands: Spot[] = [];
    for (const player of players) {
      const left = Math.max(0, player.arrive - time) * body * 3.4;
      const x = player.at * width + (player.fromRight ? left : -left);
      const hand = drawActor(pen, player, {
        x,
        left,
        side: player.fromRight ? 1 : -1,
        ground: horizon - groundAt(x) + 2,
        body,
        since: time - player.arrive,
        flow,
        cheers,
        energy: energy * still,
        color: colors.students,
      });
      if (player.act === "kite") hands.push(hand);
    }
    slots.forEach((slot, i) => drawFlight(slot, i, hands[i], flow, passed));
    paintHill(pen, colors.students, width, horizon, groundAt);
  }

  /** The picture on a string. It follows how much was sent, but never jumps. */
  function drawFlight(slot: Slot, index: number, hand: Spot, flow: number, passed: number) {
    const now = state.flights.find(({ key }) => key === slot.flight?.key);
    if (now) slot.flight = now;
    else if (slot.flight && !slot.flight.isDone) slot.flight = undefined; // Cancelled, or it failed
    if (!slot.flight) {
      const next = state.flights.find(({ key, isDone }) => !isDone && !seen.has(key));
      if (!next || time < 1.6) return;
      seen.add(next.key);
      Object.assign(slot, { flight: next, height: 0, gone: 0, image: undefined });
    }
    const { isClip, preview, sent, isDone } = slot.flight!;
    if (preview && !slot.image) {
      slot.image = new Image();
      slot.image.src = preview;
      if (isCalm) slot.image.onload = () => draw(0); // Nothing else would draw it before the next change
    }
    const goal = isDone ? 1 : 0.1 + sent * 0.75;
    slot.height = Math.min(goal, slot.height + passed * Math.max(0.25, (goal - slot.height) * 3));
    if (isDone && slot.height > 0.97) slot.gone += passed / 0.45;
    if (slot.gone >= 1) return void (slot.flight = undefined);

    const { body, horizon, isWide } = place;
    const wide = body * (isClip ? 1.5 : 1.2) * (isWide ? 1.1 : 1);
    const size: Spot = [wide, wide * (isClip ? 0.5625 : 0.72)];
    const top = isWide ? 0.17 + index * 0.07 : 0.57 + (index % 2) * 0.05;
    const sway = Math.sin(flow * 0.9 + index * 2) * body * 0.12;
    const x = hand[0] + body * (isWide ? 0.5 : 0.25) * slot.height + sway * slot.height;
    const y = mix(hand[1] - size[1], horizon * top, easeOut(slot.height));
    pen.globalAlpha = 1 - slot.gone;
    drawString(pen, palette(), hand, [x, y + size[1] / 2], body * 0.22 * slot.height);
    if (slot.gone) {
      const strength = Math.sin(Math.PI * slot.gone);
      paintGlow(pen, palette().halo, { x, y, radius: wide * 1.3, strength, floor: horizon });
    }
    drawPicture(pen, slot.image, [x, y], size, {
      isClip,
      tilt: Math.sin(flow * 1.1 + index * 1.7) * 0.07,
      grow: mix(0.6, 1, clamp(slot.height * 3)) * (1 + slot.gone * 0.35),
    });
    pen.globalAlpha = 1;
  }

  // ---- Running ----

  const isBusy = () =>
    state.progress !== undefined || slots.some(({ flight }) => flight) || time < awake;
  let last = 0;
  function next(now: number) {
    frame = requestAnimationFrame(next);
    // 30 pictures a second are enough here, and leave the phone's power for the upload.
    if (now - last < 30) return;
    last = now;
    const passed = Math.min(0.1, (now - (before ?? now)) / 1000);
    before = now;
    time += passed;
    if (state.progress !== undefined) awake = time + SETTLE;
    draw(passed);
    if (!isBusy()) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }
  function run() {
    if (isOver) return;
    // "Reduce motion": one picture for each change, with everything already where it belongs
    if (isCalm) return draw(1);
    if (frame) return;
    before = undefined;
    frame = requestAnimationFrame(next);
  }
  const observer = new ResizeObserver(() => {
    if (canvas.clientWidth === 0) return;
    if (canvas.clientWidth === place.width && canvas.clientHeight === place.height) return;
    place = measure();
    draw(0);
  });
  observer.observe(canvas);
  draw(0);
  run();

  return {
    update(newState: SkyState) {
      if (newState.isHappy && !state.isHappy) {
        happySince = time;
        awake = time + SETTLE;
      }
      if (!newState.isHappy) happySince = undefined;
      state = newState;
      run();
    },
    repaint: () => draw(0),
    stop() {
      isOver = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
    },
  };
}

/** A photo as a small print, or a clip as a wide frame with a play sign. Until its picture is ready, it glows. */
function drawPicture(
  pen: Pen,
  image: HTMLImageElement | undefined,
  [x, y]: Spot,
  [width, height]: Spot,
  { isClip, tilt, grow }: { isClip: boolean; tilt: number; grow: number },
) {
  const edge = 3;
  pen.save();
  pen.translate(x, y);
  pen.rotate(tilt);
  pen.scale(grow, grow);
  pen.fillStyle = "#fff";
  pen.shadowColor = "rgb(3 24 53 / 0.35)";
  pen.shadowBlur = 14;
  pen.fillRect(-width / 2 - edge, -height / 2 - edge, width + edge * 2, height + edge * 2);
  pen.shadowColor = "transparent";
  if (image?.complete && image.naturalWidth > 0) {
    // Like "object-fit: cover": fills the frame, without stretching the picture
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const [cutW, cutH] = [width / scale, height / scale];
    const left = (image.naturalWidth - cutW) / 2;
    const top = (image.naturalHeight - cutH) / 2;
    pen.drawImage(image, left, top, cutW, cutH, -width / 2, -height / 2, width, height);
  } else {
    const light = pen.createLinearGradient(0, -height / 2, 0, height / 2);
    light.addColorStop(0, "#e2a551");
    light.addColorStop(1, "#ffe3a8");
    pen.fillStyle = light;
    pen.fillRect(-width / 2, -height / 2, width, height);
  }
  if (isClip) {
    pen.fillStyle = "rgb(3 24 53 / 0.75)";
    pen.beginPath();
    pen.arc(0, 0, height * 0.24, 0, 7);
    pen.fill();
    pen.fillStyle = "#fff";
    pen.beginPath();
    pen.moveTo(-height * 0.07, -height * 0.11);
    pen.lineTo(height * 0.13, 0);
    pen.lineTo(-height * 0.07, height * 0.11);
    pen.fill();
  }
  pen.restore();
}
