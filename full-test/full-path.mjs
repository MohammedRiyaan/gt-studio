// Tests the whole way of a video, as the admin does it on a phone: log in, upload, render, approve, download.
//
//   npm test       takes one to two minutes
//
// The website, the render worker and the browser are the real ones. Supabase and the storage are stand-ins on this
// computer, so the test needs no internet and no password, and can't touch the school's data. See README.md.
import { execFile, execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { chromium } from "playwright-core";
import { BUCKET, startStorage } from "./stand-in-storage.mjs";
import { ADMIN, SECRET_KEY, startSupabase } from "./stand-in-supabase.mjs";

const project = resolve(import.meta.dirname, "..");
const frontend = join(project, "frontend");
const demo = join(project, "backend/demo");
const results = join(import.meta.dirname, "test-results"); // Git ignores this folder
const work = join(results, "worker");
const python = join(project, "backend/worker/.venv/Scripts/python.exe");
const next = join(frontend, "node_modules/next/dist/bin/next");

const PORTS = { website: 3009, supabase: 54329, storage: 9109 };
const website = `http://localhost:${PORTS.website}`;
const LONGEST_RENDER = 8 * 60_000; // milliseconds
const EVENT = "Test Day";
const REEL = "The big test";
const NEW_TITLE = "The final test";

// These values win over the ones in the .env files.
const settings = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${PORTS.supabase}`,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_only_for_this_test",
  SUPABASE_URL: `http://localhost:${PORTS.supabase}`,
  SUPABASE_SECRET_KEY: SECRET_KEY,
  S3_ENDPOINT: `http://localhost:${PORTS.storage}`,
  S3_REGION: "test-region",
  S3_BUCKET: BUCKET,
  S3_ACCESS_KEY_ID: "test",
  S3_SECRET_ACCESS_KEY: "test",
  NEXT_TELEMETRY_DISABLED: "1",
  TEST_FOLDER: work,
};

const programs = [];
let browser;
let page;

/** Starts a program that keeps running. Its words are only shown if the test fails. */
function start(name, command, words, folder) {
  const program = spawn(command, words, { cwd: folder, env: settings });
  const log = [];
  program.stdout.on("data", (text) => log.push(text));
  program.stderr.on("data", (text) => log.push(text));
  programs.push({ name, program, log });
}

/** Does one step, and says whether it worked and how long it took. */
async function step(name, work) {
  const started = Date.now();
  await work();
  console.log(`  ok  ${name} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
}

function check(isRight, problem) {
  if (!isRight) throw new Error(problem);
}

async function waitForWebsite() {
  for (let attempt = 0; attempt < 60; attempt++) {
    const answer = await fetch(`${website}/login`).catch(() => undefined);
    if (answer?.ok) return;
    await new Promise((done) => setTimeout(done, 500));
  }
  throw new Error("The website didn't start.");
}

async function run() {
  check(existsSync(python), "The worker isn't set up yet: see docs/render-worker.md.");
  rmSync(results, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });

  const { tables } = await startSupabase(PORTS.supabase);
  const { files, limit } = await startStorage(PORTS.storage, website);
  await step("Build the website", () =>
    promisify(execFile)(process.execPath, [next, "build"], { cwd: frontend, env: settings }),
  );
  start("Website", process.execPath, [next, "start", "-p", String(PORTS.website)], frontend);
  start("Render worker", python, ["-u", join(import.meta.dirname, "start_worker.py")], project);
  await waitForWebsite();

  browser = await chromium.launch({ channel: "chrome" });
  const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  page = await (await browser.newContext(phone)).newPage();
  page.setDefaultTimeout(20_000);
  // Everything that the browser complains about, for example something that next.config.ts doesn't allow
  const complaints = [];
  page.on("pageerror", (error) => complaints.push(error.message));
  page.on("console", (message) => message.type() === "error" && complaints.push(message.text()));

  const button = (name) => page.getByRole("button", { name, exact: true });
  const link = (name) => page.getByRole("link", { name, exact: true });
  const createVideo = async (type, title) => {
    await link("Create video").first().click();
    await page.getByRole("radio", { name: type }).check();
    await page.getByLabel("Title").fill(title);
    await button("Create video").click();
    await page.getByRole("link", { name: title }).click();
    await page.getByRole("heading", { level: 1, name: title }).waitFor();
  };
  const addFiles = async (names) => {
    // Through the real button and the browser's window for choosing files
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button(/^Choose /).click()]);
    check(chooser.isMultiple() === names.length > 1, "The number of files that can be chosen at once is wrong.");
    await chooser.setFiles(names.map((name) => join(demo, name)));
    for (const name of names) await page.getByRole("button", { name: new RegExp(`^Open .*${name}`) }).waitFor();
  };

  await step("A visitor only gets the login page", async () => {
    await page.goto(`${website}/events`);
    check(new URL(page.url()).pathname === "/login", `The visitor is on ${page.url()}`);
  });
  await step("Log in", async () => {
    await page.getByLabel("Email").fill(ADMIN.email);
    await page.getByLabel("Password", { exact: true }).fill("wrong");
    await button("Log in").click();
    await page.getByText("The email or password is wrong").waitFor();
    await page.getByLabel("Password", { exact: true }).fill(ADMIN.password);
    await button("Log in").click();
    await page.waitForURL("**/events");
  });
  await step("Create an event", async () => {
    await link("New event").first().click();
    await page.getByLabel("Event name").fill(EVENT);
    await page.getByLabel("Event date").fill("2026-12-20");
    await button("Create event").click();
    await page.getByRole("heading", { level: 1, name: EVENT }).waitFor();
  });
  await step("YouTube video: choose photos and a clip together, and upload them", async () => {
    await createVideo(/YouTube/, "Photos of the test");
    await addFiles(["demo-school.jpg", "demo-kites.jpg", "demo-iphone.heic", "demo-clip-sideways.mp4"]);
    check(tables.media.length === 4, `The database has ${tables.media.length} files, not 4.`);
    check(
      tables.media.every((one) => one.thumbnail_key),
      "A file has no small picture.",
    );
    await link(EVENT).click();
  });
  await step("Reel: choose two clips together, and upload them", async () => {
    await createVideo(/Reel/, REEL);
    await addFiles(["demo-clip-upright.mp4", "demo-clip-sideways.mp4"]);
    await page.getByText(/2 clips, 0:40 of up to 1:00/).waitFor();
  });
  await step("The list shows the clips' details before the render", async () => {
    await link(EVENT).click();
    const row = page.getByRole("listitem").filter({ has: link(REEL) });
    for (const text of ["Not rendered yet", "2 clips", "0:40"]) await row.getByText(text, { exact: true }).waitFor();
    await page.getByText("Total length", { exact: true }).waitFor();
    await link(REEL).click();
  });
  const rowOf = (name) => {
    const { id } = tables.media.find((one) => one.file_name === name && one.event_id && inReel(one.id));
    return tables.video_media.find((one) => one.media_id === id && one.video_id === reelId());
  };
  const reelId = () => tables.videos.find(({ type }) => type === "reel").id;
  const inReel = (id) => tables.video_media.some((one) => one.media_id === id && one.video_id === reelId());
  await step("Clips that are too long together can't be rendered", async () => {
    const clip = tables.media.find(({ id }) => id === rowOf("demo-clip-sideways.mp4").media_id);
    const seconds = clip.duration_seconds;
    clip.duration_seconds = 55;
    await link("Start render").click();
    await page.getByRole("radio", { name: /Preview/ }).check();
    await button("Start render").click();
    // Next.js keeps the page before this one hidden, and it says the same.
    await page.getByText(/The clips are 1:05 long together/).filter({ visible: true }).waitFor();
    check(tables.jobs.length === 0, "The render was started.");
    clip.duration_seconds = seconds;
    await link(REEL).click();
  });
  const openEditor = async (name) => {
    await page.getByRole("button", { name: new RegExp(`^Open .*${name}`) }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Edit clip" }).click();
    return ["Start of the clip", "End of the clip"].map((name) => page.getByRole("slider", { name }));
  };
  await step("Cut both clips, and change the title", async () => {
    let [first, last] = await openEditor("demo-clip-upright");
    await first.focus();
    for (let i = 0; i < 4; i++) await first.press("PageUp"); // 1 second each
    await last.focus();
    await last.press("PageDown");
    await page.getByLabel("Use the clip's own sound").uncheck();
    await button("Save clip").click();
    await page.getByRole("button", { name: /^Open .* cut and without its sound/ }).waitFor();
    const { trim_start, trim_end, is_muted } = rowOf("demo-clip-upright.mp4");
    check(trim_start === 4 && trim_end > 7 && is_muted, `Saved: ${trim_start} to ${trim_end}, muted: ${is_muted}`);

    [first, last] = await openEditor("demo-clip-sideways");
    await last.focus();
    for (let i = 0; i < 25; i++) await last.press("PageDown");
    await button("Save clip").click();
    await page.getByText(/2 clips, 0:10 of up to 1:00/).filter({ visible: true }).waitFor();
    await link("Edit title").click();
    await page.getByRole("textbox", { name: "Title" }).fill(NEW_TITLE);
    await button("Save title").click();
    await page.getByRole("heading", { level: 1, name: NEW_TITLE }).waitFor();
  });
  await step("Before the render, see whether today's free downloads are enough", async () => {
    await link("Start render").click();
    const says = (words) => page.getByRole("status").getByText(words).waitFor();
    const look = async (name, words) => {
      await page.reload();
      await says(words);
      const { wide, view } = await page.evaluate(() => ({
        wide: document.documentElement.scrollWidth,
        view: innerWidth,
      }));
      check(wide <= view, `The page scrolls sideways (${name}).`);
      await page.screenshot({ path: join(results, `downloads-${name}.png`) });
    };
    await look("fine", /^This render downloads [\d.]+ MB of photos and clips\. About 1 GB a day is free/);

    const clip = tables.media.find(({ id }) => id === rowOf("demo-clip-upright.mp4").media_id);
    const size = clip.size_bytes;
    clip.size_bytes = 600_000_000;
    // A render of this morning that used the same large clip
    const earlier = { id: "earlier", video_id: rowOf("demo-clip-upright.mp4").video_id, status: "failed" };
    const now = new Date().toISOString();
    tables.jobs.push({ ...earlier, created_at: now, started_at: now, summary: { files: [{ id: clip.id }] } });
    await look("tomorrow", /Today's other renders need 600 MB, .* It will probably fail today/);
    tables.jobs.pop();
    clip.size_bytes = 1_200_000_000;
    await look("never", /^This render downloads 1\.2 GB .* Remove some clips first/);
    clip.size_bytes = size;
    limit.isReached = true;
    await look("reached", /^Today's free downloads .* A render would fail before that/);
    limit.isReached = false;
    await page.reload();
  });
  await step("Start the render", async () => {
    await page.getByRole("radio", { name: /Final video/ }).check();
    await page.getByRole("combobox", { name: "Music" }).selectOption("carefree");
    await button("Start render").click();
    await page.getByText("Rendering", { exact: true }).waitFor({ timeout: 60_000 });
  });
  await step("Render the video, and see it appear without reloading the page", () =>
    Promise.race([
      button("Approve video").waitFor({ timeout: LONGEST_RENDER }),
      page
        .getByText("Failed", { exact: true })
        .waitFor({ timeout: LONGEST_RENDER })
        .then(() => check(false, `The render failed: ${tables.jobs[0].error}`)),
    ]),
  );
  await step("Watch the video", async () => {
    const player = page.locator("video").first();
    await player.evaluate((video) => {
      video.muted = true;
      return video.play();
    });
    await page.waitForFunction(() => document.querySelector("video").currentTime > 1);
    await player.evaluate((video) => video.pause());
  });
  const [job] = tables.jobs;
  const downloadAddress = `${website}/api/videos/${job.video_id}/renders/${job.id}/download`;
  await step("Before the approval, nobody can download it", async () => {
    const answer = await page.request.get(downloadAddress);
    check(answer.status() === 403, `The website answered ${answer.status()}, not 403.`);
  });
  await step("Approve the video", async () => {
    await button("Approve video").click();
    await page.getByRole("dialog").getByRole("button", { name: "Approve video" }).click();
    await button("Download video").waitFor();
    await page.getByText('Music: "Carefree" by Kevin MacLeod').waitFor(); // The licence asks for it
    check(job.approved_at, "The database doesn't know about the approval.");
  });
  await step("Download it: a vertical Full HD video with sound", async () => {
    const [download] = await Promise.all([page.waitForEvent("download"), button("Download video").click()]);
    const file = join(results, download.suggestedFilename());
    await download.saveAs(file);
    const words = ["-v", "error", "-show_streams", "-show_format", "-of", "json", file];
    const { streams, format } = JSON.parse(execFileSync("ffprobe", words));
    const picture = streams.find((one) => one.codec_type === "video");
    const found = `${picture.codec_name} ${picture.width}x${picture.height} ${picture.r_frame_rate}`;
    check(found === "h264 1080x1920 30/1", `The video is ${found}.`);
    check(
      streams.some((one) => one.codec_type === "audio"),
      "The video has no sound.",
    );
    // The logo, the title and the ending take 5.8 seconds. The second clip covers the last 0.8 seconds of the first.
    const parts = ["demo-clip-upright.mp4", "demo-clip-sideways.mp4"].map(rowOf);
    const wanted = parts.reduce((sum, { trim_start, trim_end }) => sum + trim_end - trim_start, 0) + 5.8 - 0.8;
    check(Math.abs(format.duration - wanted) < 0.2, `The video is ${format.duration} s long, not ${wanted}.`);
    console.log(`      ${download.suggestedFilename()}, ${Math.round(format.duration)} s`);
  });
  await step("A visitor can't download it, and can't open the file without a link", async () => {
    const answers = [await fetch(downloadAddress), await fetch(`${settings.S3_ENDPOINT}/${BUCKET}/${job.result_key}`)];
    check(files.has(job.result_key), "The storage doesn't have the video.");
    check(
      answers.every(({ status }) => status === 403),
      `Answers: ${answers.map(({ status }) => status)}`,
    );
  });
  /** Opens the page with all events, looks at today's downloads there, and goes back to the video. */
  const lookAtMeter = async (name, words) => {
    const videoPage = page.url();
    await page.goto(`${website}/events`);
    await page.getByText(words).waitFor();
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      for (const width of [360, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        const { wide, isBeside } = await page.evaluate(() => {
          const [storage, downloads] = ["Storage", "Downloads today"].map((words) =>
            [...document.querySelectorAll("h2")].find((one) => one.textContent === words).getBoundingClientRect(),
          );
          const isBeside = storage.top === downloads.top && downloads.left > storage.right;
          return { wide: document.documentElement.scrollWidth, isBeside };
        });
        check(wide <= width, `The page with all events scrolls sideways at ${width} px.`);
        check(isBeside === width >= 768, `The downloads are in the wrong place at ${width} px.`);
        await page.screenshot({ path: join(results, `meter-${name}-${colorScheme}-${width}.png`), fullPage: true });
      }
    }
    await page.emulateMedia({ colorScheme: null });
    await page.setViewportSize(phone.viewport);
    await page.goto(videoPage);
  };
  await step("The page with all events shows today's downloads beside the storage", () =>
    lookAtMeter("fine", /^[\d.]+ MB of about 1 GB for renders$/),
  );
  await step("When the free downloads of the day are used up, the website says so", async () => {
    const before = complaints.length;
    limit.isReached = true;
    await page.reload();
    await page.getByText(/^The video can't be loaded.*free downloads/).waitFor();
    await button("Download video").click();
    await page.getByText(/^Today's free downloads .* are used up/).waitFor();
    await page.screenshot({ path: join(results, "limit.png") });
    await lookAtMeter("reached", /^Used up for today$/);
    limit.isReached = false;
    await button("Load video").click();
    await page.waitForFunction(() => document.querySelector("video")?.readyState > 0);
    complaints.length = before; // The browser complains about the refused files. That is on purpose.
  });
  await step("The list shows what is known about the video", async () => {
    await link(EVENT).click();
    const row = page.getByRole("listitem").filter({ has: link(NEW_TITLE) });
    for (const text of ["Approved", /^0:1\d$/, "1080 × 1920"]) await row.getByText(text, { exact: true }).waitFor();
    await page.waitForFunction((picture) => picture.naturalWidth > 100, await row.locator("img").elementHandle());
  });
  await step("Delete the reel, and nothing else", async () => {
    await button(`Delete reel ${NEW_TITLE}`).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete video" }).click();
    await page.getByRole("link", { name: NEW_TITLE }).waitFor({ state: "detached" });
    const left = [tables.videos.length, tables.media.length, tables.video_media.length, tables.jobs.length];
    check(String(left) === "1,4,4,0", `Left in the database (videos, media, links, renders): ${left}`);
    check(![...files.keys()].some((key) => key.includes(job.video_id)), "The storage still has files of the reel.");
    check(
      [...files.keys()].length === 8,
      `The storage has ${files.size} files, not the 3 photos, the clip and small pictures.`,
    );
  });
  await step("Delete the YouTube video from its own page", async () => {
    await link("Photos of the test").click();
    await button("Delete video").click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete video" }).click();
    await page.getByRole("heading", { level: 1, name: EVENT }).waitFor();
    await page.getByText("No videos yet").waitFor();
    check(tables.media.length === 0 && files.size === 0, "Photos are left in the database or the storage.");
  });
  await step("The browser had nothing to complain about", () =>
    // The wrong password and the refused download are on purpose, and aren't errors of the page.
    check(complaints.length === 0, complaints.join("\n")),
  );
}

async function cleanUp() {
  await browser?.close();
  for (const { program } of programs) {
    // Also the programs that this one has started. "taskkill" fails if it has already ended.
    if (program.exitCode === null) {
      await promisify(execFile)("taskkill", ["/T", "/F", "/PID", String(program.pid)]).catch(() => {});
    }
  }
  rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
}

const started = Date.now();
try {
  console.log("Full test: log in, upload, render, approve, download\n");
  await run();
  console.log(`\nEverything works. It took ${Math.round((Date.now() - started) / 1000)} s.`);
} catch (error) {
  process.exitCode = 1;
  console.error(`\n  FAILED  ${error.stack}\n${error.stdout ?? ""}`);
  const picture = join(results, "failed.png");
  if (await page?.screenshot({ path: picture, fullPage: true }).catch(() => undefined)) {
    console.error(`What the page looked like: ${picture}`);
  }
  for (const { name, log } of programs) console.error(`\n--- ${name} ---\n${log.join("").slice(-3000)}`);
} finally {
  await cleanUp();
}
process.exit();
