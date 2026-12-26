// Under a finished video stands a hill. While the video waits for the approval, only the student with the camera is
// there. After it, the others come running: they cheer, lift the cup, and their kites go up beside the video.
import { drawActor, drawKite, drawString, type Spot, type Student } from "./students";
import {
  clamp,
  easeInOut,
  easeOut,
  fitCanvas,
  mix,
  paintGlow,
  paintHill,
  palette,
  part,
  wantsCalm,
} from "./tools";

const START = 0.7; // Seconds. First the light runs around the video.
const CHEER = 2.6;
const END = 7;

// at: counted from the middle, in body heights. "edge": stands below the left or right edge of the video, with a kite.
type Player = Student & { at: number; arrive: number; edge?: -1 | 1; tone?: number };
const CAMERA: Player = { at: 1.5, arrive: -10, look: -1, tall: 1, act: "film" };
const OTHERS: Player[] = [
  { at: -3.1, arrive: 2.3, look: 1, tall: 1, act: "kite", bag: true, edge: -1 },
  { at: -1.75, arrive: 2, look: 1, tall: 0.9, act: "jump", girl: true },
  { at: -0.65, arrive: 1.9, look: 1, tall: 1.04, act: "cup" },
  { at: 0.35, arrive: 2.1, look: -1, tall: 0.82, act: "jump", bag: true },
  { at: 3, arrive: 2.2, look: 1, tall: 0.9, act: "kite", girl: true, edge: 1, tone: 1 },
];

/** "canvas" covers the video and the ground below it, and lies behind them. */
export function createCelebration(
  canvas: HTMLCanvasElement,
  video: HTMLElement,
  isApproved: boolean,
) {
  const pen = canvas.getContext("2d")!;
  const isCalm = wantsCalm();
  let time = isApproved ? END : 0;
  let before: number | undefined;
  let frame = 0;
  let isOver = false;
  let place = measure();

  function measure() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    fitCanvas(canvas, width, height);
    const box = canvas.getBoundingClientRect();
    const screen = video.getBoundingClientRect();
    const body = (box.bottom - screen.bottom) / 1.85;
    // A kite needs room beside the video. On a phone, a wide video leaves none.
    const margin = screen.left - box.left;
    return { width, height, body, margin, hasKites: margin > body * 1.1 };
  }

  const groundAt = (x: number) => {
    const { width, body } = place;
    // The hill runs out at both ends, so it doesn't look cut off.
    const ends = easeInOut(clamp(Math.min(x, width - x) / (width * 0.22)));
    return body * (0.16 + 0.07 * Math.sin((x - width / 2) / body / 1.9 + 1)) * ends;
  };

  function draw() {
    const { width, height, body, margin, hasKites } = place;
    const colors = palette();
    const flow = END * easeOut(clamp(time / END)) * 1.4;
    const light = easeInOut(part(time, [START * 0.6, START + 1.2]));
    pen.clearRect(0, 0, width, height);
    paintGlow(pen, colors.band, {
      x: width / 2,
      y: height,
      radius: Math.min(width * 0.62, body * 9),
      flat: 0.42,
      strength: 0.35 + light * 0.65,
      floor: height,
    });
    for (const player of time > 0 ? [CAMERA, ...OTHERS] : [CAMERA]) {
      const { at, edge = 0, tone = 0, arrive } = player;
      const goal =
        edge && hasKites ? width / 2 + edge * (width / 2 - margin * 0.95) : width / 2 + at * body;
      const side = at < 0 ? -1 : 1;
      const left = Math.max(0, arrive - time) * body * 3.6;
      const x = goal + side * left;
      if (x < -body || x > width + body) continue;
      const since = time - arrive;
      const hand = drawActor(pen, player, {
        x,
        left,
        side,
        ground: height - groundAt(x) + 2,
        body,
        since,
        flow,
        cheers: easeOut(clamp((time - CHEER) / 0.35)),
        energy: 1 - clamp((time - CHEER - 1.4) / (END - CHEER - 1.8)),
        hop: clamp((time - CHEER - 0.05) / 0.5),
        color: colors.students,
      });
      if (!edge || !hasKites || since < 0.1) continue;
      const up = easeOut(clamp(since / 2.6));
      const kite: Spot = [
        mix(hand[0], width / 2 + edge * (width / 2 - margin * 0.46), up) +
          Math.sin(flow * 0.9 + at) * body * 0.1 * up,
        mix(hand[1] - body * 0.3, height * (edge < 0 ? 0.24 : 0.13), up),
      ];
      drawString(pen, colors, hand, kite, body * 0.25 * up);
      drawKite(pen, colors, {
        at: kite,
        size: Math.min(body * 0.62, margin * 0.42) * mix(0.5, 1, up),
        tilt: edge * 0.24 + Math.sin(flow * 1.1 + at) * 0.09,
        flow,
        tone,
      });
    }
    paintHill(pen, colors.students, width, height, groundAt);
  }

  function next(now: number) {
    time = Math.min(END, time + Math.min(0.05, (now - (before ?? now)) / 1000));
    before = now;
    draw();
    frame = time < END && !isOver ? requestAnimationFrame(next) : 0;
  }

  const observer = new ResizeObserver(() => {
    if (canvas.clientWidth === 0) return; // Next.js hides pages that it keeps in memory.
    place = measure();
    draw();
  });
  observer.observe(canvas);
  draw();

  return {
    /** The admin has just approved the video. */
    approve() {
      if (isCalm) {
        time = END;
        return draw();
      }
      time = 0.01;
      before = undefined;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(next);
    },
    repaint: draw,
    stop() {
      isOver = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
    },
  };
}
