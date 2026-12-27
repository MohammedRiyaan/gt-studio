// Makes the pictures and the short demo video for the README, with drawn placeholder media only. It uses the real website
// and render worker, connected to the stand-ins, so no school data can get into them. The files go to docs/images/.
//
//   npm run pictures       takes about three minutes. First, inside backend/video/: npm run demo:youtube
//
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { demo, readLogs, results, startEverything, stopEverything, website } from "./programs.mjs";
import { ADMIN } from "./stand-in-supabase.mjs";

const project = resolve(import.meta.dirname, "..");
const images = join(project, "docs/images");
const youtube = join(project, "backend/output/youtube-small.mp4");
const PHONE = { width: 390, height: 780 };
const VIDEO = { width: 1280, height: 720, fps: 30 };
const PHOTOS = ["school", "library", "science", "classroom", "kites", "garden", "sports", "art", "stage"];

const ffmpeg = (...words) => execFileSync("ffmpeg", ["-y", "-v", "error", ...words.map(String)]);

// ---------- Events that are already there ----------

/** Puts events with photos and finished videos into the stand-ins, as if they had been made earlier. */
function addEvents({ tables, files }) {
  const small = new Map();
  const picture = (name, seconds) => {
    if (!small.has(name)) {
      const file = join(results, "small.jpg");
      ffmpeg(...(seconds ? ["-ss", seconds] : []), "-i", name, "-frames:v", 1, "-vf", "scale=400:-2", file);
      small.set(name, readFileSync(file));
    }
    return small.get(name);
  };
  const store = (key, type, content) => {
    files.set(key, { type, content });
    return key;
  };
  const add = (table, values) => {
    const row = { id: crypto.randomUUID(), created_at: new Date(Date.now() - 86_400_000).toISOString(), ...values };
    tables[table].push(row);
    return row;
  };

  const events = [
    ["Annual Day", "2026-12-20", [["youtube", "Annual Day Celebrations", true]]],
    ["Science Fair", "2026-12-05", [["youtube", "Young Scientists", false]]],
    [
      "Sports Day",
      "2026-11-14",
      [
        ["youtube", "Sports Day Highlights", true],
        ["reel", "The Final Race", true],
      ],
    ],
  ];
  for (const [name, event_date, videos] of events) {
    const event = add("events", { name, event_date, is_demo: true });
    for (const [type, title, isApproved] of videos) {
      const video = add("videos", { event_id: event.id, type, title });
      for (const photo of type === "youtube" ? PHOTOS : []) {
        const file = join(demo, `demo-${photo}.jpg`);
        const content = readFileSync(file);
        const media = add("media", {
          ...{ event_id: event.id, kind: "photo", file_name: `${photo}.jpg`, file_type: "image/jpeg", status: "ready" },
          size_bytes: content.length,
          storage_key: store(`uploads/${event.id}/${video.id}/${photo}.jpg`, "image/jpeg", content),
          thumbnail_key: store(`uploads/${event.id}/${video.id}/${photo}-small.jpg`, "image/jpeg", picture(file)),
        });
        add("video_media", { video_id: video.id, media_id: media.id, event_id: event.id, is_removed: false });
      }
      const place = `videos/${event.id}/${video.id}/video`;
      const still = type === "youtube" ? picture(youtube, 20) : picture(join(demo, "demo-clip-upright.mp4"), 3);
      add("jobs", {
        ...{ video_id: video.id, status: "done", quality: "final", music: "inspired", error: null },
        ...{ duration_seconds: type === "youtube" ? 120.6 : 15.8, width: 1920, height: 1080, size_bytes: 37_700_000 },
        finished_at: new Date(Date.now() - 80_000_000).toISOString(),
        approved_at: isApproved ? new Date(Date.now() - 79_000_000).toISOString() : null,
        summary: { kept: 9, removed: 0, files: [] },
        result_key: store(`${place}.mp4`, "video/mp4", readFileSync(youtube)),
        thumbnail_key: store(`${place}-small.jpg`, "image/jpeg", still),
      });
    }
  }
}

// ---------- Recording the phone ----------

/** Records what the phone shows. Each scene has its own words beside the phone. */
async function record(page) {
  const session = await page.context().newCDPSession(page);
  const scenes = [];
  let isOn = false;
  session.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    session.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    if (isOn) scenes.at(-1).frames.push({ time: metadata.timestamp, data });
  });
  await session.send("Page.startScreencast", { format: "jpeg", quality: 92, everyNthFrame: 1 });
  return {
    scenes,
    async scene(words, work) {
      // The browser only sends a picture when something changes, so the first one is taken here.
      const first = await page.screenshot({ type: "jpeg", quality: 92, scale: "css" });
      scenes.push({ words, frames: [{ time: Date.now() / 1000, data: first.toString("base64") }] });
      isOn = true;
      await work();
      isOn = false;
      scenes.at(-1).end = Date.now() / 1000;
    },
  };
}

/** One scene: the navy background with the words, and the phone on it */
async function makeScene(browser, { words, frames, end }, i) {
  const folder = join(results, `scene-${i}`);
  mkdirSync(folder);
  const times = frames.map(({ time }) => time);
  const list = frames.map(({ data }, j) => {
    writeFileSync(join(folder, `${j}.jpg`), Buffer.from(data, "base64"));
    return `file '${j}.jpg'\nduration ${Math.max(0.001, (times[j + 1] ?? end) - times[j]).toFixed(3)}`;
  });
  writeFileSync(join(folder, "list.txt"), `${list.join("\n")}\nfile '${frames.length - 1}.jpg'\n`);

  const phone = { height: 640, width: 320, left: 800, top: 40 };
  const back = join(folder, "back.png");
  await drawBack(browser, words, back, phone);
  const output = join(results, `scene-${i}.mp4`);
  ffmpeg(
    ...["-loop", 1, "-i", back, "-f", "concat", "-safe", 0, "-i", join(folder, "list.txt"), "-filter_complex"],
    `[1]fps=${VIDEO.fps},scale=${phone.width}:${phone.height}:flags=lanczos[phone];[0][phone]overlay=${phone.left}:${phone.top}:shortest=1,fps=${VIDEO.fps}`,
    ...["-t", (end - times[0]).toFixed(2), "-c:v", "libx264", "-crf", 20, "-pix_fmt", "yuv420p", output],
  );
  return output;
}

/** The words, in the fonts of the project. "phone" gets a thin gold frame. */
async function drawBack(browser, [title, text], file, phone) {
  const font = (path) =>
    `data:font/woff2;base64,${readFileSync(join(project, "backend/assets/fonts", path), "base64")}`;
  const page = await browser.newPage({ viewport: VIDEO });
  await page.setContent(`<style>
    @font-face { font-family: Heading; src: url(${font("source-serif-4/source-serif-4-latin-wght-normal.woff2")}); font-weight: 200 900 }
    @font-face { font-family: Text; src: url(${font("inter/inter-latin-wght-normal.woff2")}); font-weight: 100 900 }
    body { margin: 0; background: #031835; color: #fff; width: 1280px; height: 720px; position: relative }
    div { position: absolute; left: 96px; top: 270px; width: 580px }
    h1 { font: 600 60px/1.1 Heading; margin: 0; letter-spacing: -0.01em } p { font: 400 26px/1.45 Text; margin: 20px 0 0; color: #c5cfde }
    i { position: absolute; box-sizing: border-box; border: 3px solid #dbab59; border-radius: 6px }
    </style><div><h1>${title}</h1><p>${text}</p></div>
    ${phone ? `<i style="left:${phone.left - 6}px;top:${phone.top - 6}px;width:${phone.width + 12}px;height:${phone.height + 12}px"></i>` : ""}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file });
  await page.close();
}

// ---------- The tour ----------

async function run() {
  if (!existsSync(youtube)) throw new Error("Run this first, inside backend/video/: npm run demo:youtube");
  const started = await startEverything();
  addEvents(started);
  mkdirSync(images, { recursive: true });

  const browser = await chromium.launch({ channel: "chrome" });
  const look = { colorScheme: "dark", deviceScaleFactor: 2 };
  const desktop = await (await browser.newContext({ ...look, viewport: { width: 1280, height: 800 } })).newPage();
  const context = await browser.newContext({ ...look, viewport: PHONE, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const link = (name) => page.getByRole("link", { name, exact: true });
  const wait = (seconds) => page.waitForTimeout(seconds * 1000);
  const closeMessages = async () => {
    while (await button("Close message").count()) await button("Close message").first().click();
  };
  const logIn = async (where, type) => {
    await where.getByLabel("Email")[type]("admin@example.com");
    await where.getByLabel("Password", { exact: true })[type]("placeholder");
  };
  const take = (where, name) => where.screenshot({ path: join(images, `${name}.jpg`), type: "jpeg", quality: 85 });

  try {
    // The picture on a computer
    await desktop.goto(`${website}/login`);
    await desktop.getByLabel("Email").fill(ADMIN.email);
    await desktop.getByLabel("Password", { exact: true }).fill(ADMIN.password);
    await desktop.getByRole("button", { name: "Log in", exact: true }).click();
    await desktop.waitForURL("**/events");
    await desktop.waitForTimeout(3500);
    await take(desktop, "events");

    // The phone
    await page.goto(`${website}/login`);
    const { scenes, scene } = await record(page);
    await scene(["Log in", "Only the school's admin gets in. There is no public sign-up."], async () => {
      await wait(4);
      await logIn(page, "fill");
      await wait(0.6);
    });
    await page.getByLabel("Email").fill(ADMIN.email);
    await page.getByLabel("Password", { exact: true }).fill(ADMIN.password);
    await button("Log in").click();
    await page.waitForURL("**/events");
    await page.getByRole("link", { name: /Annual Day/ }).waitFor();
    await scene(["One band for each event", "Gold frames are approved videos: tall for reels, wide for YouTube."], () =>
      wait(3.5),
    );
    await page.getByRole("link", { name: /Annual Day/ }).click();
    await page.getByRole("heading", { level: 1, name: "Annual Day" }).waitFor();
    await link("Create video").first().click();
    await page.getByRole("radio", { name: /Reel/ }).check();
    await page.getByLabel("Title").fill("Our Sports Day");
    await scene(["Create a video", "A vertical reel, or a longer YouTube video."], async () => {
      await wait(1.8);
      await button("Create video").click();
      await link("Our Sports Day").waitFor();
      await wait(0.8);
    });
    await link("Our Sports Day").click();
    await page.getByRole("heading", { level: 1, name: "Our Sports Day" }).waitFor();
    // A slower network, as on a phone, so that the upload can be seen. The heading goes to the top of the screen.
    const network = await context.newCDPSession(page);
    const setSpeed = (uploadThroughput) =>
      network.send("Network.emulateNetworkConditions", {
        ...{ offline: false, latency: 0, downloadThroughput: -1, uploadThroughput },
      });
    await setSpeed(200_000); // Bytes per second
    await closeMessages();
    await page
      .getByRole("heading", { name: "Clips", exact: true })
      .evaluate((heading) => window.scrollTo({ top: heading.getBoundingClientRect().top + window.scrollY - 24 }));
    await scene(
      [
        "Upload from the phone",
        "The files go straight to private storage, in parts, and continue after a bad connection.",
      ],
      async () => {
        await wait(0.8);
        const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button("Choose clips").click()]);
        await chooser.setFiles(["demo-clip-upright.mp4", "demo-clip-sideways.mp4"].map((name) => join(demo, name)));
        await wait(3);
        await take(page, "phone-upload");
        await page.getByRole("button", { name: /^Open .*demo-clip-sideways/ }).waitFor();
        await wait(2.5);
      },
    );
    await setSpeed(-1);
    await closeMessages();
    await link("Start render").click();
    await page.waitForURL("**/render");
    await page.getByRole("radio", { name: /Final video/ }).check();
    await page.getByRole("combobox", { name: "Music" }).selectOption("carefree");
    await scene(
      ["Start the render", "A laptop removes blurry parts, adds the titles and music, and makes the video."],
      async () => {
        await wait(1.5);
        await button("Start render").click();
        await page.getByText("Rendering", { exact: true }).waitFor();
        await wait(3);
      },
    );
    await take(page, "phone-rendering");
    await button("Approve video").waitFor({ timeout: 8 * 60_000 });
    const player = page.locator("video").first();
    await player.evaluate((video) => {
      video.muted = true;
      video.currentTime = 1.2;
      return video.play();
    });
    await scene(["Watch and approve", "No video can be downloaded before the admin has approved it."], async () => {
      await wait(4.5);
      await player.evaluate((video) => video.pause());
      await button("Approve video").click();
      await wait(1);
      await page.getByRole("dialog").getByRole("button", { name: "Approve video" }).click();
      await button("Download video").waitFor();
      await wait(3.5);
    });
    await take(page, "phone-approved");

    // The end of the video: the reel itself, and a piece of a YouTube video
    const job = started.tables.jobs.at(-1);
    const reel = join(results, "reel.mp4");
    writeFileSync(reel, started.files.get(job.result_key).content);
    const parts = [];
    for (const [i, one] of scenes.entries()) parts.push(await makeScene(browser, one, i));
    const back = join(results, "end.png");
    const place = { left: 800, top: 40, width: 360, height: 640 };
    await drawBack(
      browser,
      ["The finished reel", "Logo, title, clips, music and ending, made without any editing."],
      back,
      place,
    );
    const end = join(results, "end.mp4");
    const encode = ["-c:v", "libx264", "-crf", 20, "-pix_fmt", "yuv420p", "-an"];
    const setup = `[1]scale=${place.width}:${place.height}[reel];[0][reel]overlay=${place.left}:${place.top}:shortest=1,fps=${VIDEO.fps}`;
    ffmpeg("-loop", 1, "-i", back, "-t", 9, "-i", reel, "-filter_complex", setup, ...encode, end);
    const wide = join(results, "wide.mp4");
    const size = `scale=${VIDEO.width}:${VIDEO.height},fps=${VIDEO.fps}`;
    ffmpeg("-ss", 1, "-t", 9, "-i", youtube, "-vf", size, ...encode, wide);
    const thanks = join(results, "thanks.mp4");
    ffmpeg("-sseof", -3.2, "-i", youtube, "-vf", size, ...encode, thanks);
    const all = [...parts, end, wide, thanks];
    writeFileSync(join(results, "all.txt"), all.map((file) => `file '${file.replaceAll("\\", "/")}'`).join("\n"));
    const together = ["-f", "concat", "-safe", 0, "-i", join(results, "all.txt")];
    ffmpeg(
      ...together,
      "-c:v",
      "libx264",
      "-crf",
      25,
      "-preset",
      "slow",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      join(images, "demo.mp4"),
    );
    // GitHub doesn't play videos inside a README, but it shows moving pictures: the same tour, smaller and a bit faster
    const moving = ["-vf", "setpts=PTS/1.5,fps=10,scale=800:-2", "-c:v", "libwebp_anim", "-quality", 60, "-loop", 0];
    ffmpeg("-i", join(images, "demo.mp4"), ...moving, join(images, "demo.webp"));
    console.log(`Done: ${images}`);
  } catch (error) {
    await page.screenshot({ path: join(results, "failed.png") }).catch(() => {});
    throw error;
  } finally {
    await browser.close();
  }
}

try {
  await run();
} catch (error) {
  process.exitCode = 1;
  console.error(error.stack, readLogs());
} finally {
  await stopEverything();
  if (!process.exitCode) rmSync(results, { recursive: true, force: true });
}
process.exit();
