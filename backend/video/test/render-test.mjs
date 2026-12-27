// Makes a short test video, to prove that rendering works and to measure how fast this laptop is.
//
//   npm run test:reel      10-second vertical video    -> backend/output/test.mp4
//   npm run test:youtube   12-second landscape sample  -> backend/output/test-landscape.mp4
//
// It has its own simple pictures. The real designs are in src/reel/ and src/youtube/.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { cpus, totalmem } from "node:os";
import { join, resolve } from "node:path";

const isLandscape = process.argv.includes("--landscape");
const backend = resolve(import.meta.dirname, "../..");
const work = join(backend, "output", isLandscape ? "work-landscape" : "work-reel");
const video = join(backend, "output", isLandscape ? "test-landscape.mp4" : "test.mp4");
const [width, height] = isLandscape ? [1920, 1080] : [1080, 1920];
const FPS = 30;

// ---------- 1. Copy what the video needs into its own folder ----------
rmSync(work, { recursive: true, force: true });
mkdirSync(join(work, "assets"), { recursive: true });
for (const [from, to] of [
  ["assets/logo/crest.png", "crest.png"],
  ["assets/fonts/source-serif-4/source-serif-4-latin-wght-normal.woff2", "serif.woff2"],
  ["assets/fonts/inter/inter-latin-wght-normal.woff2", "sans.woff2"],
  ["demo/demo-school.jpg", "school.jpg"],
  ["demo/demo-stage.jpg", "stage.jpg"],
  ["demo/demo-sports.jpg", "sports.jpg"],
]) {
  cpSync(join(backend, from), join(work, "assets", to));
}

// The YouTube video will contain clips, so the landscape sample needs moving pictures too.
// This makes a 4-second Full HD clip that slowly moves across a demo picture.
if (isLandscape) {
  execFileSync("ffmpeg", [
    ...["-y", "-loglevel", "error", "-loop", "1", "-i", join(work, "assets/sports.jpg")],
    ...["-vf", "crop=1920:1080:x='30*t':y='300+40*t',noise=alls=8:allf=t", "-t", "4"],
    ...["-r", "30", "-c:v", "libx264", "-g", "30", "-pix_fmt", "yuv420p"],
    join(work, "assets/clip.mp4"),
  ]);
}

// ---------- 2. Decide what is shown when (times in seconds) ----------
// Each part starts 0.5 s before the previous one ends, so they fade into each other.
const parts = isLandscape
  ? [
      { type: "photo", file: "school.jpg", start: 2.5, length: 3 },
      { type: "clip", file: "clip.mp4", start: 5, length: 4 },
      { type: "photo", file: "stage.jpg", start: 8.5, length: 2 },
    ]
  : [
      { type: "photo", file: "school.jpg", start: 2.5, length: 2.5 },
      { type: "photo", file: "stage.jpg", start: 4.5, length: 2.5 },
      { type: "photo", file: "sports.jpg", start: 6.5, length: 2 },
    ];
const total = isLandscape ? 12 : 10;
const endingStart = isLandscape ? 10 : 8;

const partsHtml = parts
  .map(({ type, file, start, length }, i) => {
    const time = `class="clip full" data-start="${start}" data-duration="${length}" data-track-index="${1 + (i % 2)}"`;
    return type === "clip"
      ? `<video id="part-${i}" ${time} style="z-index:${i + 1}" src="assets/${file}" muted playsinline></video>`
      : `<div id="part-${i}" ${time} style="z-index:${i + 1}"><img class="full photo" style="animation-duration:0.5s,${length}s" src="assets/${file}" alt="" /></div>`;
  })
  .join("\n      ");

// ---------- 3. Write the page that becomes the video ----------
// The sizes use "vmin" (1% of the shorter side), so both shapes share one design.
writeFileSync(
  join(work, "index.html"),
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Test video</title>
    <style>
      @font-face { font-family: "School Serif"; src: url("assets/serif.woff2"); font-weight: 200 900; }
      @font-face { font-family: "School Sans"; src: url("assets/sans.woff2"); font-weight: 100 900; }
      body { margin: 0; background: #031835; }
      #root { position: relative; width: ${width}px; height: ${height}px; overflow: hidden; background: #031835; color: #fff; }
      .full { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .screen { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; background: #031835; }
      .crest { width: 50vmin; height: 50vmin; animation: arrive 0.9s cubic-bezier(0.16, 1, 0.3, 1) both; }
      .title { font: 600 11vmin/1.15 "School Serif"; margin: 6vmin 0 0; animation: rise 0.7s 0.5s cubic-bezier(0.16, 1, 0.3, 1) both; }
      .detail { font: 500 4.4vmin/1.4 "School Sans"; color: #dbab59; margin: 2vmin 0 0; animation: rise 0.7s 0.75s cubic-bezier(0.16, 1, 0.3, 1) both; }
      .photo { animation: fade 0.5s both, drift 3s linear both; }
      #ending { animation: fade 0.5s both; }
      @keyframes arrive { from { opacity: 0; transform: scale(0.86); } }
      @keyframes rise { from { opacity: 0; transform: translateY(5vmin); } }
      @keyframes fade { from { opacity: 0; } }
      @keyframes drift { from { transform: scale(1.02); } to { transform: scale(1.1); } }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-no-timeline data-start="0" data-duration="${total}" data-fps="${FPS}" data-width="${width}" data-height="${height}">
      <div id="intro" class="clip full screen" data-start="0" data-duration="3" data-track-index="0">
        <img class="crest" src="assets/crest.png" alt="" />
        <p class="title">Demo Day</p>
        <p class="detail">23 December 2026</p>
      </div>
      ${partsHtml}
      <div id="ending" class="clip full screen" style="z-index:9" data-start="${endingStart}" data-duration="${total - endingStart}" data-track-index="0">
        <img class="crest" src="assets/crest.png" alt="" />
        <p class="title">Thank you</p>
        <p class="detail">Golden Threshold High School</p>
      </div>
    </div>
  </body>
</html>
`,
);

// ---------- 4. Render, and measure the time ----------
// These settings keep HyperFrames private (no usage data) and stop it from looking for updates.
const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: "1", HYPERFRAMES_NO_UPDATE_CHECK: "1" };
const hyperframes = join(backend, "video/node_modules/hyperframes/bin/hyperframes.mjs");
const extra = process.argv.slice(2).filter((option) => option !== "--landscape");

const startedAt = Date.now();
const result = spawnSync(
  process.execPath,
  [hyperframes, "render", work, "--output", video, "--fps", String(FPS), ...extra],
  { stdio: "inherit", env, cwd: join(backend, "video") },
);
if (result.status !== 0) {
  console.error("\nThe render failed. The messages above say why.");
  process.exit(1);
}
const seconds = (Date.now() - startedAt) / 1000;

console.log(`
Laptop:       ${cpus()[0].model.trim()}, ${Math.round(totalmem() / 1024 ** 3)} GB memory
Video:        ${video} (${total} seconds, ${(statSync(video).size / 1024 ** 2).toFixed(1)} MB)
Render time:  ${seconds.toFixed(1)} seconds, or ${(seconds / total).toFixed(1)} seconds for each second of video
5 minutes:    a 5-minute video would take roughly ${Math.round(((seconds / total) * 300) / 60)} minutes`);
