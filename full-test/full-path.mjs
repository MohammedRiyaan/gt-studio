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
  const { files } = await startStorage(PORTS.storage, website);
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
  await step("Reel: upload a clip", async () => {
    await createVideo(/Reel/, REEL);
    await addFiles(["demo-clip-upright.mp4"]);
  });
  await step("The list shows the clip's details before the render", async () => {
    await link(EVENT).click();
    const row = page.getByRole("listitem").filter({ has: link(REEL) });
    for (const text of ["Not rendered yet", "0:10", "1080 × 1920"])
      await row.getByText(text, { exact: true }).waitFor();
    await page.getByText("Clip length", { exact: true }).waitFor();
    await link(REEL).click();
  });
  await step("Cut the clip, and change the title", async () => {
    await link("Edit clip").click();
    const [first, last] = [page.getByLabel("Start of the clip"), page.getByLabel("End of the clip")];
    await first.focus();
    for (let i = 0; i < 2; i++) await first.press("PageUp"); // 1 second each
    await last.focus();
    await last.press("PageDown");
    await page.getByLabel("Use the clip's own sound").uncheck();
    await button("Save clip").click();
    await page.getByRole("button", { name: /^Open .* cut and without its sound/ }).waitFor();
    const { trim_start, trim_end, is_muted } = tables.video_media.at(-1);
    check(trim_start === 2 && trim_end > 5 && is_muted, `Saved: ${trim_start} to ${trim_end}, muted: ${is_muted}`);
    await link("Edit title").click();
    await page.getByRole("textbox", { name: "Title" }).fill(NEW_TITLE);
    await button("Save title").click();
    await page.getByRole("heading", { level: 1, name: NEW_TITLE }).waitFor();
  });
  await step("Start the render", async () => {
    await link("Start render").click();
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
    // The logo, the title and the ending take 5.8 seconds.
    const { trim_start, trim_end } = tables.video_media.at(-1);
    const wanted = trim_end - trim_start + 5.8;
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
