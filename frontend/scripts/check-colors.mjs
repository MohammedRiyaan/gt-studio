// Checks that the design system's colours are easy to read, in light and in dark mode. Run: npm run check:colors
// Text needs a contrast of 4.5 to 1. Borders and icons need 3 to 1.
// Words on a drawn sky can't be checked here, because the colour behind them is different everywhere.
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const modes = { light: { white: "#ffffff" }, dark: { white: "#ffffff" } };
const HEX = "#[0-9a-f]{6}";
// Either one colour for both modes, or light-dark(#one, #other)
for (const [, name, one, light, dark] of css.matchAll(
  new RegExp(`--color-([\\w-]+):\\s*(?:(${HEX})|light-dark\\((${HEX}),\\s*(${HEX})\\))`, "g"),
)) {
  modes.light[name] = one ?? light;
  modes.dark[name] = one ?? dark;
}

const pairs = [
  // [text or line colour, background, needed contrast]
  ...["canvas", "surface", "hover", "bar"].flatMap((back) => [
    ["ink", back, 4.5],
    ["muted", back, 4.5],
    ["mark", back, 3],
  ]),
  ["ink", "input-on", 4.5],
  ["on-main", "main", 4.5],
  ["on-main", "main-hover", 4.5],
  ["white", "danger-fill", 4.5],
  ["white", "danger-strong", 4.5],
  ["danger", "canvas", 4.5],
  ["danger", "surface", 4.5],
  ["date", "canvas", 4.5],
  ["field", "canvas", 3],
  ["field", "surface", 3],
  ["edge", "canvas", 3],
  ["ink", "line", 3],
  ...["info", "success", "warning", "danger"].map((name) => [name, `${name}-soft`, 4.5]),
  // The same in both modes: the large view of a photo, and the bar while choosing
  ["white", "navy", 4.5],
  ["white", "navy-soft", 4.5],
  ["on-navy", "navy", 4.5],
  ["gold", "navy", 4.5],
  ["gold", "navy-soft", 4.5],
  ["navy", "gold", 4.5],
];

function brightness(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

let failed = 0;
for (const [mode, colors] of Object.entries(modes)) {
  for (const [front, back, needed] of pairs) {
    if (!colors[front] || !colors[back]) throw new Error(`Missing colour: ${front} or ${back}`);
    const [high, low] = [brightness(colors[front]), brightness(colors[back])].sort((a, b) => b - a);
    const contrast = (high + 0.05) / (low + 0.05);
    const ok = contrast >= needed;
    if (!ok) failed++;
    console.log(
      `${ok ? "ok  " : "FAIL"} ${mode}: ${front} on ${back}: ${contrast.toFixed(1)} (needs ${needed})`,
    );
  }
}
process.exit(failed ? 1 : 0);
