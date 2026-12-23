// Checks that the design system's colours are easy to read. Run: npm run check:colors
// Text needs a contrast of 4.5 to 1. Borders and icons need 3 to 1.
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const colors = { white: "#ffffff" };
for (const [, name, hex] of css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/g)) colors[name] = hex;

const pairs = [
  // [text or line colour, background, needed contrast]
  ["navy", "white", 4.5],
  ["navy", "canvas", 4.5],
  ["muted", "white", 4.5],
  ["muted", "canvas", 4.5],
  ["white", "navy", 4.5],
  ["white", "navy-soft", 4.5],
  ["on-navy", "navy", 4.5],
  ["gold", "navy", 4.5],
  ["gold", "navy-soft", 4.5],
  ["white", "danger", 4.5],
  ["white", "danger-strong", 4.5],
  ["danger", "white", 4.5],
  ["danger", "canvas", 4.5],
  ["field", "white", 3],
  ["navy", "line", 3],
  ...["info", "success", "warning", "danger"].map((name) => [name, `${name}-soft`, 4.5]),
];

function brightness(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

let failed = 0;
for (const [front, back, needed] of pairs) {
  const [light, dark] = [brightness(colors[front]), brightness(colors[back])].sort((a, b) => b - a);
  const contrast = (light + 0.05) / (dark + 0.05);
  const ok = contrast >= needed;
  if (!ok) failed++;
  console.log(
    `${ok ? "ok  " : "FAIL"} ${front} on ${back}: ${contrast.toFixed(1)} (needs ${needed})`,
  );
}
process.exit(failed ? 1 : 0);
