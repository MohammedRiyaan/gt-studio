// What the drawn scenes have in common: the colours of the sky, and a little arithmetic.
// The scenes are drawn with the browser's own canvas. No library, so they stay small.
import { currentTheme } from "@/lib/theme";

export type Pen = CanvasRenderingContext2D;
export type Color = [r: number, g: number, b: number];
/** Where in the glow (0 is the middle, 1 the edge), the colour there, and how strong it is */
type GlowStop = [at: number, r: number, g: number, b: number, alpha: number];

export type Palette = {
  /** From top to bottom. Each pair is: before sunrise, and when the sun is up. */
  sky: [Color, Color][];
  /** "page" is --color-canvas in globals.css, so nobody sees where the picture ends. */
  water: { far: [Color, Color]; near: [Color, Color]; page: Color };
  /** The light along the horizon, and around the sun */
  band: GlowStop[];
  halo: GlowStop[];
  path: string;
  students: string;
  farHill: string;
  behindForm: string;
  flash: string;
  string: string;
  bows: string;
  kites: [string, string][];
  hasStars: boolean;
};

const PALETTES: Record<"light" | "dark", Palette> = {
  dark: {
    sky: [
      [
        [2, 9, 24],
        [3, 24, 53],
      ],
      [
        [3, 18, 42],
        [13, 52, 107],
      ],
      [
        [7, 34, 74],
        [64, 112, 172],
      ],
    ],
    water: {
      far: [
        [5, 26, 58],
        [33, 72, 124],
      ],
      near: [
        [3, 18, 42],
        [8, 38, 80],
      ],
      page: [3, 24, 53],
    },
    band: [
      [0, 190, 220, 252, 0.95],
      [0.3, 92, 150, 220, 0.6],
      [0.65, 40, 88, 164, 0.3],
      [1, 20, 50, 110, 0],
    ],
    halo: [
      [0, 240, 247, 255, 1],
      [0.36, 186, 216, 250, 0.8],
      [0.6, 92, 146, 214, 0.36],
      [1, 40, 90, 170, 0],
    ],
    path: "#d3e5fb",
    students: "#020b1b",
    farHill: "#0b2a55",
    behindForm: "3 18 42",
    flash: "214 232 255",
    string: "222 236 255",
    bows: "#f4f8ff",
    kites: [
      ["#cfe2fb", "#2f6fc4"],
      ["#ffffff", "#5f9be6"],
    ],
    hasStars: true,
  },
  light: {
    sky: [
      [
        [176, 200, 230],
        [104, 170, 232],
      ],
      [
        [198, 217, 239],
        [164, 208, 245],
      ],
      [
        [220, 232, 246],
        [232, 244, 254],
      ],
    ],
    water: {
      far: [
        [196, 216, 238],
        [158, 201, 240],
      ],
      near: [
        [222, 234, 247],
        [205, 228, 249],
      ],
      page: [241, 247, 253],
    },
    band: [
      [0, 255, 255, 255, 0.9],
      [0.3, 232, 244, 255, 0.6],
      [0.65, 190, 220, 250, 0.2],
      [1, 160, 200, 245, 0],
    ],
    halo: [
      [0, 255, 255, 255, 1],
      [0.36, 255, 255, 255, 0.9],
      [0.62, 220, 238, 255, 0.4],
      [1, 170, 210, 250, 0],
    ],
    path: "#ffffff",
    students: "#0a2a57",
    farHill: "#7fb0e2",
    behindForm: "240 247 254",
    flash: "255 255 255",
    string: "16 50 100",
    bows: "#0f3f86",
    kites: [
      ["#ffffff", "#0f4fa8"],
      ["#d8e9fd", "#2a78dc"],
    ],
    hasStars: false,
  },
};
export const palette = () => PALETTES[currentTheme()];

export const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** How much of a stretch of time is over, from 0 to 1 */
export const part = (time: number, [from, to]: [number, number]) =>
  clamp((time - from) / (to - from));
export const mix = (a: number, b: number, x: number) => a + (b - a) * x;
export const easeOut = (x: number) => 1 - (1 - x) ** 3;
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
export const mixColor = ([a, b]: [Color, Color], x: number) =>
  `rgb(${a.map((value, i) => Math.round(mix(value, b[i], x))).join(" ")})`;

/** Always the same "random" numbers, so the sky looks the same on every visit. */
export function randomFrom(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** "Reduce motion" is on: show how a scene ends, without the way there. */
export const wantsCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Sharp on phones, without drawing four times as much as anybody can see */
export function fitCanvas(canvas: HTMLCanvasElement, width: number, height: number, sharpest = 2) {
  const scale = Math.min(devicePixelRatio, sharpest);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d")!.setTransform(scale, 0, 0, scale, 0, 0);
}

export function paintSky(pen: Pen, colors: Palette, width: number, horizon: number, dawn: number) {
  const sky = pen.createLinearGradient(0, 0, 0, horizon);
  colors.sky.forEach((pair, i) => sky.addColorStop([0, 0.55, 1][i], mixColor(pair, dawn)));
  pen.fillStyle = sky;
  pen.fillRect(0, 0, width, horizon);
}

export type Star = [x: number, y: number, size: number];
export function scatterStars(count: number, width: number, horizon: number): Star[] {
  const random = randomFrom(11);
  return Array.from({ length: count }, () => [
    random() * width,
    random() ** 1.5 * horizon * 0.85,
    0.4 + random() * 0.9,
  ]);
}
export function paintStars(pen: Pen, stars: Star[], horizon: number, dawn: number, shift = 0) {
  pen.fillStyle = "#fff";
  for (const [x, y, size] of stars) {
    pen.globalAlpha = (1 - dawn * 0.6) * 0.8 * (1 - y / horizon);
    pen.fillRect(x + shift, y, size * 1.4, size * 1.4);
  }
  pen.globalAlpha = 1;
}

/** Light adds to the sky, it is not painted over it. Nothing of it falls below "floor". */
export function paintGlow(
  pen: Pen,
  stops: GlowStop[],
  {
    x,
    y,
    radius,
    flat = 1,
    strength,
    floor,
  }: Record<"x" | "y" | "radius" | "strength" | "floor", number> & { flat?: number },
) {
  if (strength <= 0) return;
  pen.save();
  pen.beginPath();
  pen.rect(x - radius, y - radius, radius * 2, floor - y + radius);
  pen.clip();
  pen.globalCompositeOperation = "screen";
  pen.translate(x, y);
  pen.scale(1, flat);
  const light = pen.createRadialGradient(0, 0, 0, 0, 0, radius);
  for (const [at, r, g, b, alpha] of stops) {
    light.addColorStop(at, `rgb(${r} ${g} ${b} / ${Math.min(1, alpha * strength)})`);
  }
  pen.fillStyle = light;
  pen.fillRect(-radius, -radius, radius * 2, radius * 2);
  pen.restore();
}

/** A few flat clouds, only by day. Each is: share of the width, share of the height, size. */
export function paintClouds(
  pen: Pen,
  clouds: [x: number, y: number, size: number][],
  {
    width,
    horizon,
    unit,
    drift,
    dawn,
  }: Record<"width" | "horizon" | "unit" | "drift" | "dawn", number>,
) {
  pen.fillStyle = "#fff";
  pen.globalAlpha = dawn * 0.75;
  for (const [x, y, size] of clouds) {
    const r = size * unit;
    const left = x * width + drift * r;
    const top = y * horizon;
    pen.beginPath();
    for (const [dx, dy, puff] of [
      [-1.5, 0.02, 0.48],
      [-0.7, -0.3, 0.78],
      [0.4, -0.48, 0.98],
      [1.45, -0.12, 0.62],
    ]) {
      pen.moveTo(left + (dx + puff) * r, top + dy * r);
      pen.arc(left + dx * r, top + dy * r, puff * r, 0, 7);
    }
    pen.roundRect(left - 2.1 * r, top - 0.12 * r, 4.3 * r, 0.62 * r, 0.31 * r);
    pen.fill();
  }
  pen.globalAlpha = 1;
}

/** A hill from the left to the right edge, standing on "floor" */
export function paintHill(
  pen: Pen,
  color: string,
  width: number,
  floor: number,
  heightAt: (x: number) => number,
) {
  pen.fillStyle = color;
  pen.beginPath();
  pen.moveTo(0, floor);
  for (let x = 0; x <= width + 8; x += 8) pen.lineTo(x, floor - heightAt(x));
  pen.lineTo(width + 8, floor);
  pen.fill();
}
