// Tests the whole way of a video, as the admin does it on a phone: log in, upload, render, approve, download.
//
//   npm test       takes one to two minutes
//
// The website, the render worker and the browser are the real ones. Supabase and the storage are stand-ins on this
// computer, so the test needs no internet and no password, and can't touch the school's data. See README.md.
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { chromium } from "playwright-core";
import {
  demo,
  logFile,
  readLogs,
  results,
  say,
  startEverything,
  stopEverything,
  storageAddress,
  website,
} from "./programs.mjs";
import { ADMIN, DEMO } from "./stand-in-supabase.mjs";

const LONGEST_RENDER = 8 * 60_000; // milliseconds
const EVENT = "Test Day";
const REEL = "The big test";
const NEW_TITLE = "The final test";
const YOUTUBE = "Photos of the test";

let browser;
let page;

/** Does one step, and says whether it worked and how long it took. */
async function step(name, work) {
  const started = Date.now();
  await work();
  say(`  ok  ${name} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
}

function check(isRight, problem) {
  if (!isRight) throw new Error(problem);
}

async function run() {
  let started;
  await step("Build and start the website", async () => (started = await startEverything()));
  const { tables, files, limit, allowed, busy } = started;

  browser = await chromium.launch({ channel: "chrome" });
  const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  page = await (await browser.newContext(phone)).newPage();
  page.setDefaultTimeout(20_000);
  // Everything that the browser complains about, for example something that next.config.ts doesn't allow
  const complaints = [];
  // Every change that the admin makes, to send it again as the demo account
  const changes = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (request.method() === "GET" || !request.url().startsWith(website) || pathname === "/login") return;
    changes.push({ request, address: request.url(), method: request.method(), data: request.postDataBuffer() });
  });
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
  const addFiles = async (names, isMany = names.length > 1) => {
    // Through the real button and the browser's window for choosing files
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button(/^Choose /).click()]);
    check(chooser.isMultiple() === isMany, "The number of files that can be chosen at once is wrong.");
    await chooser.setFiles(names.map((name) => join(demo, name)));
    for (const name of names) await page.getByRole("button", { name: new RegExp(`^Open .*${name}`) }).waitFor();
  };

  await step("A visitor only gets the login page", async () => {
    await page.goto(`${website}/events`);
    check(new URL(page.url()).pathname === "/login", `The visitor is on ${page.url()}`);
  });
  await step("WhatsApp gets a picture and a title for a shared link", async () => {
    const answer = await fetch(website, { headers: { "User-Agent": "WhatsApp/2.23.20.0" } });
    const head = (await answer.text()).split("</head>")[0];
    const read = (name) => new RegExp(`property="og:${name}" content="([^"]+)"`).exec(head)?.[1];
    check(read("title") === "GT Studio", `The title is ${read("title")}`);
    const { pathname } = new URL(read("image"));
    const picture = await fetch(website + pathname, { redirect: "manual" });
    check(picture.headers.get("content-type") === "image/jpeg", `No picture, but status ${picture.status}`);
  });
  await step("A phone can install the website as an app", async () => {
    // Phones read this file without a login, so it must not lead to the login page.
    const answer = await fetch(`${website}/manifest.webmanifest`, { redirect: "manual" });
    check(answer.status === 200, `The manifest gives status ${answer.status}`);
    const { icons, display, start_url } = await answer.json();
    check(display === "standalone" && start_url === "/events", `It opens ${start_url} as ${display}`);
    for (const { src, sizes } of icons) {
      const picture = await fetch(website + src, { redirect: "manual" });
      const bytes = Buffer.from(await picture.arrayBuffer());
      // A PNG file says its width in bytes 16 to 19.
      check(picture.status === 200 && `${bytes.readUInt32BE(16)}` === sizes.split("x")[0], `${src} isn't ${sizes}`);
    }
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
  await step("If the storage doesn't know the website's address, the upload says so, and goes on later", async () => {
    await createVideo(/YouTube/, YOUTUBE);
    const before = complaints.length;
    allowed.site = "http://192.168.0.7:3000";
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button("Choose photos and clips").click()]);
    await chooser.setFiles(join(demo, "demo-school.jpg"));
    await page.getByText(/^The storage doesn't accept files from http:\/\/localhost:3009 yet/).waitFor();
    await page.screenshot({ path: join(results, "address.png") });
    allowed.site = website;
    await button("Try again").click();
    await page.getByRole("button", { name: /^Open .*demo-school/ }).waitFor();
    complaints.length = before; // The browser complains about the refused files. That is on purpose.
  });
  await step("A connection that breaks for a moment isn't blamed on the address, and the upload goes on", async () => {
    const before = complaints.length;
    let broken = 0;
    await page.route(`${storageAddress}/**`, (route) =>
      route.request().method() === "PUT" && !broken++ ? route.abort() : route.continue(),
    );
    const question = page.waitForResponse(`${website}/api/upload-address`);
    await addFiles(["demo-kites.jpg"], true);
    check((await (await question).json()).isAllowed === true, "The website thinks that its address is refused.");
    check(!(await page.getByText(/^The storage doesn't accept/).count()), "The address is blamed.");
    await page.unroute(`${storageAddress}/**`);
    complaints.length = before;
  });
  await step("Without internet the list of failed uploads stays, and they go on later", async () => {
    const context = await browser.newContext({ ...phone, storageState: await page.context().storageState() });
    const other = await context.newPage();
    other.setDefaultTimeout(20_000);
    await other.addInitScript(() => {
      // Like a laptop whose Wi-Fi has no internet: it says that everything is fine, so the uploads don't wait.
      Object.defineProperty(navigator, "onLine", { get: () => true });
      // They give up after a minute. Here the pauses between the tries are shorter.
      const wait = window.setTimeout;
      window.setTimeout = (work, time, ...more) => wait(work, time >= 1000 ? time / 20 : time, ...more);
    });
    await other.goto(page.url());
    const choose = other.getByRole("button", { name: "Choose photos and clips" });
    const [chooser] = await Promise.all([other.waitForEvent("filechooser"), choose.click()]);
    await context.setOffline(true);
    await chooser.setFiles(join(demo, "demo-library.jpg"));
    await other.getByText(/^The connection was lost/).waitFor();
    await other.waitForTimeout(1500); // Time enough for the page to be loaded again, which must not happen now
    const tryAgain = other.getByRole("button", { name: "Try again" });
    check(await tryAgain.isVisible(), `The list of uploads is gone. The browser shows ${other.url()}`);
    await context.setOffline(false);
    await tryAgain.click();
    await other.getByRole("button", { name: /^Open .*demo-library/ }).waitFor();
    await context.close();
    await page.reload();
  });
  await step("YouTube video: choose photos and a clip together, and upload them", async () => {
    await addFiles(["demo-iphone.heic", "demo-clip-sideways.mp4"]);
    check(tables.media.length === 5, `The database has ${tables.media.length} files, not 5.`);
    check(
      tables.media.every((one) => one.thumbnail_key),
      "A file has no small picture.",
    );
  });
  await step("A YouTube video with too little in it can't be rendered", async () => {
    await link("Start render").click();
    await page.getByRole("radio", { name: /Preview/ }).check();
    await button("Start render").click();
    await page
      .getByText(/^A YouTube video lasts at least 2:00, .* Add more of them first/)
      .filter({ visible: true })
      .waitFor();
    check(tables.jobs.length === 0, "The render was started.");
    await link(YOUTUBE).click();
    await link(EVENT).click();
  });
  await step("Reel: choose two clips together, and upload them", async () => {
    await createVideo(/Reel/, REEL);
    // The storage refuses a part, so it is sent again. On a slow line, the percentage must not go backwards then.
    const before = complaints.length;
    busy.times = 1;
    const network = await page.context().newCDPSession(page);
    const slow = { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: 400_000 }; // bytes a second
    await network.send("Network.emulateNetworkConditions", slow);
    await page.evaluate(() => {
      window.percentages = [];
      new MutationObserver(() => {
        // Next.js keeps the page before this one hidden, with its own bar.
        const bars = [...document.querySelectorAll('progress[aria-label="Upload"]')];
        const bar = bars.find((one) => one.checkVisibility());
        if (bar && bar.value !== window.percentages.at(-1)) window.percentages.push(bar.value);
      }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["value"] });
    });
    await addFiles(["demo-clip-upright.mp4", "demo-clip-sideways.mp4"]);
    await page.getByText(/2\sclips, 0:40 of up to 1:00/).waitFor();
    const shown = await page.evaluate(() => window.percentages);
    check(busy.times === 0 && shown.length > 5, "No part was refused, so this tested nothing.");
    await network.detach(); // The line is fast again
    check(
      shown.every((percent, i) => !i || percent >= shown[i - 1]),
      `The percentage goes backwards: ${shown}`,
    );
    complaints.length = before;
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
    await page
      .getByText(/The clips are 1:05 long together/)
      .filter({ visible: true })
      .waitFor();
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
    await page
      .getByText(/2\sclips, 0:10 of up to 1:00/)
      .filter({ visible: true })
      .waitFor();
    await link("Edit title").click();
    await page.getByRole("textbox", { name: "Title" }).fill(NEW_TITLE);
    await button("Save title").click();
    await page.getByRole("heading", { level: 1, name: NEW_TITLE }).waitFor();
  });
  await step("Before the render, see whether today's free downloads are enough", async () => {
    await link("Start render").click();
    await page.waitForURL("**/render"); // Reloading earlier would load the page before this one.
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
    // Looking at the two clips in the editor was counted too.
    // "\s" also finds the space where no new line begins.
    await look("fine", /^This render .* About [\d.]+\sMB is already used or needed today\. About 1\sGB a day is free/);

    const clip = tables.media.find(({ id }) => id === rowOf("demo-clip-upright.mp4").media_id);
    const size = clip.size_bytes;
    clip.size_bytes = 600_000_000;
    // A render of this morning that used the same large clip
    const earlier = { id: "earlier", video_id: rowOf("demo-clip-upright.mp4").video_id, status: "failed" };
    const now = new Date().toISOString();
    // It knows its files only if it came far enough. If not, all of them count.
    for (const summary of [{ files: [{ id: clip.id }] }, null]) {
      tables.jobs.push({ ...earlier, created_at: now, started_at: now, summary });
      await look(
        "tomorrow",
        // 1 GB without the 600 MB of that render, and without the little that the editor loaded
        /^This render will probably fail today\. It downloads 60\d\sMB, and only about (39\d|400)\sMB of today's free 1\sGB is left/,
      );
      tables.jobs.pop();
    }
    clip.size_bytes = 1_200_000_000;
    await look("never", /^This render will probably fail\. It downloads 1\.2\sGB .* Remove some clips first/);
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
  const countAll = () => tables.downloads.reduce((sum, { bytes }) => sum + bytes, 0);
  const countedBefore = countAll();
  await step("Render the video, and see it appear without reloading the page", () =>
    Promise.race([
      button("Approve video").waitFor({ timeout: LONGEST_RENDER }),
      page
        .getByText("Failed", { exact: true })
        .waitFor({ timeout: LONGEST_RENDER })
        .then(() => check(false, `The render failed: ${tables.jobs[0].error}`)),
    ]),
  );
  await step("Watch the video, and see it counted as downloaded", async () => {
    const player = page.locator("video").first();
    await player.evaluate((video) => {
      video.muted = true;
      return video.play();
    });
    await page.waitForFunction(() => document.querySelector("video").currentTime > 1);
    await player.evaluate((video) => video.pause());
    // The browser only loads a bit more than what was watched. The website is told a moment later.
    const loaded = await player.evaluate(({ buffered, duration }) => buffered.end(buffered.length - 1) / duration);
    const share = () => (countAll() - countedBefore) / tables.jobs[0].size_bytes;
    for (let i = 0; i < 12 && share() < loaded - 0.03; i++) await page.waitForTimeout(500);
    check(loaded > 0.1 && Math.abs(share() - loaded) < 0.03, `Counted ${share()} of the video, not ${loaded}.`);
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
    say(`      ${download.suggestedFilename()}, ${Math.round(format.duration)} s`);
  });
  await step("A visitor can't download it, and can't open the file without a link", async () => {
    const answers = [await fetch(downloadAddress), await fetch(`${storageAddress}/${job.result_key}`)];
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
    // A late part of the page arrives hidden and is then put in its place, so for a moment its text is there twice.
    await page.getByText(words).filter({ visible: true }).waitFor();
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
  await step("The page with all events shows today's downloads beside the storage", async () => {
    check(tables.downloads.at(-1).bytes === job.size_bytes, "The download wasn't counted.");
    // The render's two clips, and what was watched and downloaded, as whole MB like on the page
    const files = tables.media.filter(({ id }) => job.summary.files.some((one) => one.id === id));
    const all = [...files.map(({ size_bytes }) => size_bytes), ...tables.downloads.map(({ bytes }) => bytes)];
    const MB = all.reduce((sum, bytes) => sum + bytes, 0) / 1_000_000;
    await lookAtMeter("fine", /^About [\d.]+\sMB of 1\sGB used$/);
    await page.goto(`${website}/events`);
    const amount = page.getByText(/^About .* used$/).first();
    const shown = parseFloat((await amount.textContent()).slice(6));
    check(Math.abs(shown - MB) <= 1, `The page shows ${shown} MB, not ${MB}.`);
    // The storage can be slow to say if the limit is reached. The amount must not wait for that.
    let goOn;
    limit.wait = new Promise((done) => (goOn = done));
    try {
      await page.reload({ waitUntil: "commit" });
      await amount.waitFor({ timeout: 5000 });
    } finally {
      limit.wait = undefined;
      goOn();
    }
    await page.waitForLoadState();
    await page.goBack();
  });
  await step("When the free downloads of the day are used up, the website says so", async () => {
    const before = complaints.length;
    limit.isReached = true;
    await page.reload();
    await page.getByText(/^The video can't be loaded.*free downloads/).waitFor();
    await button("Download video").click();
    await page.getByText(/^Today's free downloads .* are used up/).waitFor();
    await page.screenshot({ path: join(results, "limit.png") });
    await lookAtMeter("reached", /^Used up for today$/);

    // The small pictures: a symbol and the name instead of a blank tile
    const tile = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: /^Open .*upright/ }) });
    await tile.scrollIntoViewIfNeeded();
    await tile.getByText("demo-clip-upright.mp4").waitFor();
    check(!(await tile.locator("img").count()), "A blank picture is still there.");
    // The large view and the page for cutting: the reason, and not that the browser can't play the clip
    await tile.getByRole("button").click();
    const reason = /^Today's free downloads .* are used up/;
    await page.getByRole("dialog").getByText(reason).waitFor();
    await page.getByRole("dialog").getByRole("link", { name: "Edit clip" }).click();
    await page.getByRole("alert").filter({ hasText: reason }).waitFor();
    await page.screenshot({ path: join(results, "limit-clip.png") });
    await link(NEW_TITLE).click();
    await page.getByRole("heading", { level: 1, name: NEW_TITLE }).waitFor(); // Or the wrong page is loaded again

    // "Retry" asks first. For a moment, the finished render plays one that has failed.
    const real = { ...job };
    Object.assign(job, { status: "failed", error: "Only for this test.", result_key: null, approved_at: null });
    await page.reload();
    await button("Retry").click();
    const question = page.getByRole("dialog");
    await question.getByText(/^Today's free downloads .* A render would fail before that/).waitFor();
    await page.screenshot({ path: join(results, "limit-retry.png") });
    await question.getByRole("button", { name: "Not now" }).click();
    check(tables.jobs.length === 1, "The render was started without an answer.");
    Object.assign(job, real);
    await page.reload();
    await page.getByText(/^The video can't be loaded.*free downloads/).waitFor();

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
  await step("The demo account sees the video, but no way to change anything", async () => {
    const visitor = await (await browser.newContext(phone)).newPage();
    visitor.setDefaultTimeout(20_000);
    await visitor.goto(`${website}/login`);
    await visitor.getByLabel("Email").fill(DEMO.email);
    await visitor.getByLabel("Password", { exact: true }).fill(DEMO.password);
    await visitor.getByRole("button", { name: "Log in", exact: true }).click();
    await visitor.waitForURL("**/events");
    const words =
      /\b(new event|create|start|choose|select|edit|delete|remove|restore|approve|download|make|retry)\b|free up/i;
    const eventPage = `/events/${tables.events[0].id}`;
    const videoPage = `${eventPage}/videos/${job.video_id}`;
    for (const [address, heading] of [
      ["/events", "Events"],
      [eventPage, EVENT],
      [videoPage, NEW_TITLE],
    ]) {
      await visitor.goto(website + address);
      await visitor.getByRole("heading", { level: 1, name: heading }).waitFor();
      await visitor.waitForLoadState("networkidle");
      for (const role of ["button", "link"]) {
        const found = await visitor.getByRole(role, { name: words }).allTextContents();
        check(found.length === 0, `The demo account sees on ${address}: ${found}`);
      }
      await visitor.screenshot({ path: join(results, `demo-${heading}.png`), fullPage: true });
    }
    await visitor.waitForFunction(() => document.querySelector("video")?.readyState > 0);
    // The pages with forms send it away.
    const forms = ["/events/new", "/events/free-up", `${eventPage}/edit`, `${eventPage}/videos/new`];
    for (const address of [...forms, `${videoPage}/edit`, `${videoPage}/render`]) {
      await visitor.goto(website + address);
      await visitor.waitForURL(`${website}/events`);
    }

    // The admin also presses "Delete video", but that request is stopped on its way. It is only needed for the next part.
    const complaintsBefore = complaints.length;
    const stopChanges = (route) => (route.request().method() === "POST" ? route.abort() : route.continue());
    await page.route(`${website}/**`, stopChanges);
    const changesBefore = changes.length;
    await page.goto(website + eventPage);
    await button(`Delete reel ${NEW_TITLE}`).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete video" }).click();
    for (let i = 0; i < 20 && changes.length === changesBefore; i++) await page.waitForTimeout(100);
    await page.unroute(`${website}/**`, stopChanges);
    await page.reload();
    complaints.length = complaintsBefore;

    // Now past the screen: every request that changed something for the admin, sent again with the demo login
    const database = () => JSON.stringify({ ...tables, worker_status: [] });
    const [before, filesBefore] = [database(), files.size];
    const actions = new Set();
    for (const { request, address, method, data } of changes) {
      const all = await request.allHeaders();
      const headers = Object.fromEntries(
        ["accept", "content-type", "next-action", "next-router-state-tree", "origin"]
          .filter((name) => all[name])
          .map((name) => [name, all[name]]),
      );
      if (all["next-action"]) actions.add(all["next-action"]);
      const answer = await visitor.request.fetch(address, { method, headers, data: data ?? undefined });
      const text = await answer.text();
      const isRefused = answer.status() === 403 || address.endsWith("/api/downloads") || text.includes("can only look");
      check(
        isRefused,
        `The demo account wasn't refused: ${method} ${address} (${answer.status()}) ${text.slice(0, 300)}`,
      );
    }
    check(database() === before && files.size === filesBefore, "The demo account changed something.");
    check((await visitor.request.get(downloadAddress)).status() === 403, "The demo account can download.");
    // Create an event and a video, edit a clip and a title, start a render, approve and delete a video
    check(actions.size >= 7, `Only ${actions.size} kinds of changes were tried.`);
    say(`      ${changes.length} requests of the admin were sent again, with ${actions.size} kinds of changes`);

    await visitor.goto(`${website}/new-password`);
    await visitor.getByLabel("New password").fill("a-new-password");
    await visitor.getByLabel("Confirm password").fill("a-new-password");
    await visitor.getByRole("button", { name: "Save password" }).click();
    await visitor.getByText("The password of the demo login can't be changed.").waitFor();
    await visitor.context().close();
  });
  await step("Delete the reel, and nothing else", async () => {
    await button(`Delete reel ${NEW_TITLE}`).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete video" }).click();
    await page.getByRole("link", { name: NEW_TITLE }).waitFor({ state: "detached" });
    // The button is gone. Somebody who works with the keyboard goes on from the heading of the list.
    await page.waitForFunction(() => document.activeElement.textContent === "Videos");
    const left = [tables.videos.length, tables.media.length, tables.video_media.length, tables.jobs.length];
    check(String(left) === "1,5,5,0", `Left in the database (videos, media, links, renders): ${left}`);
    check(![...files.keys()].some((key) => key.includes(job.video_id)), "The storage still has files of the reel.");
    check(
      files.size === 10,
      `The storage has ${files.size} files, not the 4 photos, the clip and small pictures.`,
    );
  });
  await step("Delete the YouTube video from its own page", async () => {
    await link(YOUTUBE).click();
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

const started = Date.now();
try {
  say("Full test: log in, upload, render, approve, download\n");
  await run();
  say(`\nEverything works. It took ${Math.round((Date.now() - started) / 1000)} s.`);
} catch (error) {
  process.exitCode = 1;
  say(`\n  FAILED  ${error.stack}\n${error.stdout ?? ""}`);
  const picture = join(results, "failed.png");
  if (await page?.screenshot({ path: picture, fullPage: true }).catch(() => undefined)) {
    say(`What the page looked like: ${picture}`);
  }
  console.log(readLogs());
  console.log(`\nThe whole output: ${logFile}`);
} finally {
  await browser?.close();
  await stopEverything();
}
process.exit();
