// Makes one finished video from a manifest (see lib/manifest.mjs for what goes in it).
//
//   node src/make-video.mjs <manifest.json> [output.mp4] [--preview]
//
// Without an output name, the video is saved in backend/output/ under the manifest's name.
// --preview makes a rough video that is ready much sooner, to check the content before the real render.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { readManifest } from "./lib/manifest.mjs";
import { FPS } from "./lib/media.mjs";
import { makeReel } from "./reel/make.mjs";
import { makeYoutube } from "./youtube/make.mjs";

const backend = resolve(import.meta.dirname, "../..");

// A preview is 720p instead of 1080p, with half the frames. Fewer frames save the most time: drawing a small
// frame takes nearly as long as drawing a large one.
const PREVIEW = { scale: 2 / 3, fps: 15, options: ["--quality", "draft"] };
const FINAL = { scale: 1, fps: FPS, options: [] };

function makeVideo(manifestPath, outputPath, isPreview) {
  const startedAt = Date.now();
  const seconds = () => ((Date.now() - startedAt) / 1000).toFixed(0);
  const { scale, fps, options } = isPreview ? PREVIEW : FINAL;
  const manifest = readManifest(manifestPath);
  const name = basename(manifestPath, ".json") + (isPreview ? "-preview" : "");
  const output = resolve(outputPath ?? join(backend, "output", `${name}.mp4`));

  // 1. A fresh working folder with the files that every video needs
  const work = join(backend, "output", `work-${name}`);
  const assets = join(work, "assets");
  rmSync(work, { recursive: true, force: true });
  mkdirSync(assets, { recursive: true });
  mkdirSync(dirname(output), { recursive: true });
  cpSync(join(backend, "assets/logo/crest.png"), join(assets, "crest.png"));
  cpSync(join(backend, "assets/fonts/source-serif-4/source-serif-4-latin-wght-normal.woff2"), join(assets, "serif.woff2"));
  cpSync(join(backend, "assets/fonts/inter/inter-latin-wght-normal.woff2"), join(assets, "sans.woff2"));

  // 2. The media, the sound and the page
  console.log("Preparing the media and the sound...");
  const make = manifest.type === "reel" ? makeReel : makeYoutube;
  const { total, summary } = make(manifest, work, scale);
  const preparedIn = seconds();

  // 3. Render. These settings stop HyperFrames from sending usage data or looking for updates, and
  // "--frames-cache-dir off" stops it from keeping copies of the pictures in Windows' temporary folder.
  console.log("Rendering...");
  const hyperframes = join(backend, "video/node_modules/hyperframes/bin/hyperframes.mjs");
  const result = spawnSync(
    process.execPath,
    [hyperframes, "render", work, "--output", output, "--fps", String(fps), "--frames-cache-dir", "off", ...options],
    {
      stdio: "inherit",
      cwd: join(backend, "video"),
      env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: "1", HYPERFRAMES_NO_UPDATE_CHECK: "1" },
    },
  );
  if (result.status !== 0) throw new Error("The render failed. The messages above say why.");

  const megabytes = (statSync(output).size / 1024 ** 2).toFixed(1);
  console.log(`\nDone: ${output}`);
  console.log(summary);
  console.log(`Video ${total.toFixed(1)} s, ${megabytes} MB, made in ${seconds()} s (${preparedIn} s of that to prepare the media)`);
}

const words = process.argv.slice(2);
const isPreview = words.includes("--preview");
const [manifestPath, outputPath] = words.filter((word) => word !== "--preview");
if (!manifestPath) {
  console.error("Say which manifest to use, for example: node src/make-video.mjs ../demo/reel-upright.json");
  process.exit(1);
}
try {
  makeVideo(manifestPath, outputPath, isPreview);
} catch (error) {
  console.error(`\n${error.message}`);
  process.exit(1);
}
