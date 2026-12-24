// Makes one finished video from a manifest (see lib/manifest.mjs for what goes in it).
//
//   node src/make-video.mjs <manifest.json> [output.mp4]
//
// Without an output name, the video is saved in backend/output/ under the manifest's name.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { readManifest } from "./lib/manifest.mjs";
import { FPS, prepareClip } from "./lib/media.mjs";
import { makeSoundtrack } from "./lib/sound.mjs";
import { buildReel, FRAME, reelTimes } from "./reel/scenes.mjs";

const backend = resolve(import.meta.dirname, "../..");

function makeVideo(manifestPath, outputPath) {
  const startedAt = Date.now();
  const manifest = readManifest(manifestPath);
  const name = basename(manifestPath, ".json");
  const output = resolve(outputPath ?? join(backend, "output", `${name}.mp4`));

  // 1. A fresh working folder with everything the page needs
  const work = join(backend, "output", `work-${name}`);
  const assets = join(work, "assets");
  rmSync(work, { recursive: true, force: true });
  mkdirSync(assets, { recursive: true });
  mkdirSync(dirname(output), { recursive: true });
  cpSync(join(backend, "assets/logo/crest.png"), join(assets, "crest.png"));
  cpSync(join(backend, "assets/fonts/source-serif-4/source-serif-4-latin-wght-normal.woff2"), join(assets, "serif.woff2"));
  cpSync(join(backend, "assets/fonts/inter/inter-latin-wght-normal.woff2"), join(assets, "sans.woff2"));

  // 2. The clip sets the length, and the sound is made to match
  console.log("Preparing the clip and the sound...");
  const clip = prepareClip(manifest.media[0].file, join(assets, "clip.mp4"), FRAME);
  if (clip.duration < 3) throw new Error(`The clip is only ${clip.duration.toFixed(1)} s long. It must be at least 3 s.`);
  const times = reelTimes(clip.duration);
  const clipIsHeard = makeSoundtrack(manifest.music, manifest.media[0].file, times, join(assets, "sound.wav"));

  // 3. The scenes
  writeFileSync(join(work, "index.html"), buildReel(manifest, clip));

  // 4. Render. These settings stop HyperFrames from sending usage data or looking for updates.
  console.log("Rendering...");
  const hyperframes = join(backend, "video/node_modules/hyperframes/bin/hyperframes.mjs");
  const result = spawnSync(
    process.execPath,
    [hyperframes, "render", work, "--output", output, "--fps", String(FPS)],
    {
      stdio: "inherit",
      cwd: join(backend, "video"),
      env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: "1", HYPERFRAMES_NO_UPDATE_CHECK: "1" },
    },
  );
  if (result.status !== 0) throw new Error("The render failed. The messages above say why.");

  const megabytes = (statSync(output).size / 1024 ** 2).toFixed(1);
  console.log(`\nDone: ${output}`);
  console.log(`Sound: ${clipIsHeard ? "music and the clip's own sound" : "music only (the clip has no sound, or almost none)"}`);
  console.log(`Clip ${clip.duration.toFixed(1)} s, video ${times.total.toFixed(1)} s, ${megabytes} MB, made in ${((Date.now() - startedAt) / 1000).toFixed(0)} s`);
}

const [manifestPath, outputPath] = process.argv.slice(2);
if (!manifestPath) {
  console.error("Say which manifest to use, for example: node src/make-video.mjs ../demo/reel-upright.json");
  process.exit(1);
}
try {
  makeVideo(manifestPath, outputPath);
} catch (error) {
  console.error(`\n${error.message}`);
  process.exit(1);
}
