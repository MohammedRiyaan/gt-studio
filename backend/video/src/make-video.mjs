// Makes one finished video from a manifest (see lib/manifest.mjs for what goes in it).
//
//   node src/make-video.mjs <manifest.json> [output.mp4] [--preview] [--check]
//
// Without an output name, the video is saved in backend/output/ under the manifest's name.
// --preview makes a rough video that is ready much sooner, to check the content before the real render.
// --check only checks the manifest and makes nothing.
//
// If something goes wrong, the reason is the only thing written to "stderr", so the Python worker can read it there.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { readManifest } from "./lib/manifest.mjs";
import { FPS } from "./lib/media.mjs";
import { makeReel } from "./reel/make.mjs";
import { makeYoutube } from "./youtube/make.mjs";

const backend = resolve(import.meta.dirname, "../..");
const hyperframes = join(backend, "video/node_modules/hyperframes/bin/hyperframes.mjs");

// A preview is 720p instead of 1080p, with half the frames. Fewer frames save the most time: drawing a small
// frame takes nearly as long as drawing a large one.
const PREVIEW = { scale: 2 / 3, fps: 15, options: ["--quality", "draft"] };
const FINAL = { scale: 1, fps: FPS, options: [] };

function makeVideo(manifestPath, outputPath, isPreview) {
  const name = basename(manifestPath, ".json") + (isPreview ? "-preview" : "");
  const output = resolve(outputPath ?? join(backend, "output", `${name}.mp4`));
  const manifest = check(manifestPath);

  // Everything temporary goes into one working folder beside the video, which is always deleted at the end
  const work = join(dirname(output), `work-${name}`);
  const removeWork = () => rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  removeWork();
  try {
    render(manifest, work, output, isPreview);
  } finally {
    removeWork();
  }
}

/** Finds mistakes that would stop the video, before any slow work begins. Gives back the manifest. */
function check(manifestPath) {
  if (!existsSync(hyperframes)) throw new Error("HyperFrames is not installed. Run this inside backend/video/: npm ci");
  return readManifest(manifestPath);
}

function render(manifest, work, output, isPreview) {
  const startedAt = Date.now();
  const seconds = () => ((Date.now() - startedAt) / 1000).toFixed(0);
  const { scale, fps, options } = isPreview ? PREVIEW : FINAL;

  // 1. The page's folder with the files that every video needs, and a folder for HyperFrames' own temporary files
  const page = join(work, "page");
  const assets = join(page, "assets");
  const temp = join(work, "temp");
  mkdirSync(assets, { recursive: true });
  mkdirSync(temp);
  cpSync(join(backend, "assets/logo/crest.png"), join(assets, "crest.png"));
  cpSync(join(backend, "assets/fonts/source-serif-4/source-serif-4-latin-wght-normal.woff2"), join(assets, "serif.woff2"));
  cpSync(join(backend, "assets/fonts/inter/inter-latin-wght-normal.woff2"), join(assets, "sans.woff2"));

  // 2. The media, the sound and the page
  console.log("Preparing the media and the sound...");
  const make = manifest.type === "reel" ? makeReel : makeYoutube;
  const { total, summary } = make(manifest, page, scale);
  const preparedIn = seconds();

  // 3. Render. These settings stop HyperFrames from sending usage data or looking for updates, and
  // "--frames-cache-dir off" stops it from keeping copies of the pictures for the next video.
  console.log("Rendering...");
  const result = spawnSync(
    process.execPath,
    [hyperframes, "render", page, "--output", output, "--fps", String(fps), "--frames-cache-dir", "off", ...options],
    {
      // The last "1" sends HyperFrames' own messages to the normal output
      stdio: ["ignore", "inherit", 1],
      cwd: join(backend, "video"),
      env: {
        ...process.env,
        TEMP: temp,
        TMP: temp,
        // HyperFrames keeps a history with copies of all photos in the Windows user folder. Here it is deleted at the end.
        HYPERFRAMES_HISTORY_ROOT: join(temp, "history"),
        HYPERFRAMES_NO_TELEMETRY: "1",
        HYPERFRAMES_NO_UPDATE_CHECK: "1",
      },
    },
  );
  if (result.status !== 0 || !existsSync(output)) {
    throw new Error("The render failed: the program that draws the video stopped with an error. Its messages say why.");
  }

  const megabytes = (statSync(output).size / 1024 ** 2).toFixed(1);
  console.log(`\nDone: ${output}`);
  console.log(summary);
  console.log(`Video ${total.toFixed(1)} s, ${megabytes} MB, made in ${seconds()} s (${preparedIn} s of that to prepare the media)`);
}

const words = process.argv.slice(2);
const isPreview = words.includes("--preview");
const [manifestPath, outputPath] = words.filter((word) => !word.startsWith("--"));
if (!manifestPath) {
  console.error("Say which manifest to use, for example: node src/make-video.mjs ../demo/reel-upright.json");
  process.exit(1);
}
try {
  if (words.includes("--check")) check(manifestPath);
  else makeVideo(manifestPath, outputPath, isPreview);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
