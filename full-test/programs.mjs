// Starts the website and the render worker, connected to the stand-ins for Supabase and the storage. The full test and
// the pictures for the README both use it. Nothing here can reach the school's data.
import { execFile, spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { BUCKET, startStorage } from "./stand-in-storage.mjs";
import { SECRET_KEY, startSupabase } from "./stand-in-supabase.mjs";

const project = resolve(import.meta.dirname, "..");
const frontend = join(project, "frontend");
export const demo = join(project, "backend/demo");
export const results = join(import.meta.dirname, "test-results"); // Git ignores this folder
const work = join(results, "worker");
const python = join(project, "backend/worker/.venv/Scripts/python.exe");
const next = join(frontend, "node_modules/next/dist/bin/next");

// The whole output of the newest runs is kept, to find out later why something failed. Git ignores this folder.
const logs = join(import.meta.dirname, "logs");
const KEPT_LOGS = 10;
const time = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" }); // like 2026-12-27 13:45:10
export const logFile = join(logs, `${time.replace(" ", "_").replaceAll(":", "-")}.log`);

const PORTS = { website: 3009, supabase: 54329, storage: 9109 };
export const website = `http://localhost:${PORTS.website}`;
export const storageAddress = `http://localhost:${PORTS.storage}/${BUCKET}`;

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

/** Writes into the log file of this run. */
function keep(text) {
  mkdirSync(logs, { recursive: true });
  appendFileSync(logFile, text);
}

/** Shows a line, and also writes it into the log file. */
export function say(line) {
  console.log(line);
  keep(`${line}\n`);
}

/** Starts a program that keeps running. Its words go into the log file, and are only shown if something fails. */
function start(name, command, words, folder) {
  const program = spawn(command, words, { cwd: folder, env: settings });
  const log = [];
  const listen = (text) => {
    log.push(text);
    const words = String(text).replace(/^.*Capturing frame.*\n?/gm, ""); // Hundreds of lines that say nothing
    keep(words.replace(/^(?=.)/gm, `[${name}] `));
  };
  program.stdout.on("data", listen);
  program.stderr.on("data", listen);
  programs.push({ name, program, log });
}

async function waitForWebsite() {
  for (let attempt = 0; attempt < 60; attempt++) {
    const answer = await fetch(`${website}/login`).catch(() => undefined);
    if (answer?.ok) return;
    await new Promise((done) => setTimeout(done, 500));
  }
  throw new Error("The website didn't start.");
}

/** Builds and starts everything. Gives back what is in the stand-ins: the tables, the files and the daily limit. */
export async function startEverything() {
  if (!existsSync(python)) throw new Error("The worker isn't set up yet: see docs/render-worker.md.");
  rmSync(results, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  keep(""); // Now this run has its file too
  for (const old of readdirSync(logs).sort().slice(0, -KEPT_LOGS)) rmSync(join(logs, old));

  const { tables } = await startSupabase(PORTS.supabase);
  const { files, limit, allowed, busy } = await startStorage(PORTS.storage, website);
  await promisify(execFile)(process.execPath, [next, "build"], { cwd: frontend, env: settings });
  start("Website", process.execPath, [next, "start", "-p", String(PORTS.website)], frontend);
  start("Render worker", python, ["-u", join(import.meta.dirname, "start_worker.py")], project);
  await waitForWebsite();
  return { tables, files, limit, allowed, busy };
}

/** The last things that the website and the worker said. The log file has all of it. */
export const readLogs = () =>
  programs.map(({ name, log }) => `\n--- ${name} ---\n${log.join("").slice(-3000)}`).join("\n");

export async function stopEverything() {
  for (const { program } of programs) {
    // Also the programs that this one has started. "taskkill" fails if it has already ended.
    if (program.exitCode === null) {
      await promisify(execFile)("taskkill", ["/T", "/F", "/PID", String(program.pid)]).catch(() => {});
    }
  }
  rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
}
