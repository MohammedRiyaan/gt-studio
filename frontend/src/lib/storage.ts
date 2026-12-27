import "server-only";
import { createHash } from "node:crypto";
import { AwsV4Signer } from "aws4fetch";
import { LimitReached } from "./storage-limit";

// The private storage for photos and videos (Backblaze B2, see docs/storage.md). Files never pass through this
// website: the browser gets a link that allows exactly one thing, for a short time.
// The keys stay on the server. A link contains a signature made with them, never the secret key itself.

const UPLOAD_SECONDS = 10 * 60;
const VIEW_SECONDS = 60 * 60;
const DOWNLOAD_SECONDS = 15 * 60; // to begin or continue a download. One that is running goes on.
const LONGEST_WAIT = 10_000; // milliseconds. Joining the parts of a clip can take a few seconds.
const LONGEST_DELETE = 60_000; // for up to 1000 files at once

/** Everything below "uploads/" is deleted after 30 days. scripts/setup-storage.mjs sets that rule. */
export function mediaKeys(video: { id: string; eventId: string }, mediaId: string, ending: string) {
  const start = `uploads/${video.eventId}/${video.id}/${mediaId}`;
  return { file: `${start}.${ending}`, thumbnail: `${start}-small.jpg` };
}

/** Allows sending one file of exactly this type and size to this place. */
export function uploadLink(key: string, type: string, bytes: number) {
  return sign("PUT", key, UPLOAD_SECONDS, {
    headers: { "Content-Type": type, "Content-Length": String(bytes) },
    allHeaders: true, // The type and size are part of the signature, so another file is refused.
  });
}

/** Whether the storage takes files that a browser sends from this website address: the same question a browser asks. */
export async function mayUploadFrom(site: string) {
  const answer = await askStorage(await sign("PUT", "uploads/check/address.txt", 60), {
    method: "OPTIONS",
    headers: {
      Origin: site,
      "Access-Control-Request-Method": "PUT",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  const allowed = answer.headers.get("Access-Control-Allow-Origin");
  return allowed === site || allowed === "*";
}

/**
 * Shows one file. The link stops working after 30 to 60 minutes. It stays the same for half an hour,
 * so a phone doesn't load the same picture again each time the page is refreshed.
 */
export function viewLink(key: string) {
  const halfHour = 30 * 60 * 1000;
  const start = new Date(Math.floor(Date.now() / halfHour) * halfHour);
  const datetime = start.toISOString().replace(/[:-]|\.\d{3}/g, ""); // like 20261225T103000Z
  return sign("GET", key, VIEW_SECONDS, { datetime });
}

/** Saves one file on the phone or laptop under this name, instead of showing it. The link stops working after 15 minutes. */
export function downloadLink(key: string, fileName: string) {
  // Old programs only understand plain letters, so they get a simpler name.
  const plain = fileName.replace(/[^\x20-\x7e]|["\\%]/g, "_");
  const full = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (letter) => `%${letter.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return sign("GET", key, DOWNLOAD_SECONDS, {
    query: {
      "response-content-disposition": `attachment; filename="${plain}"; filename*=UTF-8''${full}`,
    },
  });
}

/** The size and the first bytes of a stored file, or undefined if it isn't there. */
export async function readStart(key: string, bytes: number) {
  const answer = await askStorage(await sign("GET", key, 60), {
    headers: { Range: `bytes=0-${bytes - 1}` },
  });
  if (answer.status === 404) return undefined;
  if (!answer.ok) {
    const text = await answer.text();
    if (text.includes("cap exceeded")) throw new LimitReached();
    throw new Error(`The storage answered ${answer.status}: ${text}`);
  }
  // "bytes 0-63/123456": the number at the end is the size of the whole file.
  const size = Number(answer.headers.get("Content-Range")?.split("/")[1]);
  return { size, start: new Uint8Array(await answer.arrayBuffer()) };
}

// ---------- Large files, sent in parts ----------
// The storage keeps the parts until joinParts() makes one file of them. Parts that are never joined cost nothing for
// long: scripts/setup-storage.mjs sets a rule that deletes them after a day.

/** Prepares an upload in parts, and gives back its id. */
export async function startParts(key: string, type: string) {
  const link = await sign("POST", key, 60, {
    headers: { "Content-Type": type },
    allHeaders: true,
    query: { uploads: "" },
  });
  const answer = await askStorage(link, { method: "POST", headers: { "Content-Type": type } });
  const uploadId = /<UploadId>(.+?)<\/UploadId>/.exec(await answer.text())?.[1];
  if (!answer.ok || !uploadId) throw new Error(`Starting an upload failed (${answer.status}).`);
  return uploadId;
}

/** Allows sending one part of exactly this size. */
export function partLink(key: string, uploadId: string, part: number, bytes: number) {
  return sign("PUT", key, UPLOAD_SECONDS, {
    headers: { "Content-Length": String(bytes) },
    allHeaders: true,
    query: { uploadId, partNumber: String(part) },
  });
}

/** Makes one file of the parts. Gives back false if they are gone, or don't add up to this size. */
export async function joinParts(key: string, uploadId: string, bytes: number) {
  const list = await askStorage(await sign("GET", key, 60, { query: { uploadId } }));
  if (list.status === 404) return false;
  const text = await list.text();
  if (!list.ok) throw new Error(`The parts can't be listed (${list.status}): ${text}`);

  const read = (part: string, name: string) =>
    new RegExp(`<${name}>(.+?)</${name}>`).exec(part)?.[1] ?? "";
  const parts = text.match(/<Part>[\s\S]+?<\/Part>/g) ?? [];
  const total = parts.reduce((sum, part) => sum + Number(read(part, "Size")), 0);
  if (total !== bytes) return false;

  const names = ["PartNumber", "ETag"];
  const wanted = parts.map(
    (part) =>
      `<Part>${names.map((name) => `<${name}>${read(part, name)}</${name}>`).join("")}</Part>`,
  );
  const joined = await askStorage(await sign("POST", key, 60, { query: { uploadId } }), {
    method: "POST",
    body: `<CompleteMultipartUpload>${wanted.join("")}</CompleteMultipartUpload>`,
  });
  // The storage can begin with "200 OK" and still report a problem in the text.
  const answer = await joined.text();
  if (!joined.ok || answer.includes("<Error>")) {
    throw new Error(`The parts can't be joined (${joined.status}): ${answer}`);
  }
  return true;
}

/** Throws the parts of a cancelled upload away. */
export async function deleteParts(key: string, uploadId: string) {
  const link = await sign("DELETE", key, 60, { query: { uploadId } });
  const answer = await askStorage(link, { method: "DELETE" });
  if (!answer.ok && answer.status !== 404) {
    throw new Error(`The parts can't be deleted (${answer.status}): ${await answer.text()}`);
  }
}

// ---------- Everything that is stored ----------
// The storage keeps older versions of a file, and a normal delete only hides it. Both still take up space, so these
// functions work with versions.

/** The bytes of one video: its uploads (also small pictures and previews), and its finished versions */
export type VideoBytes = { uploads: number; finished: number };

/** How many bytes are stored in total, for each event and for each video. Asks once for every 1000 files. */
export async function measureStorage() {
  let bytes = 0;
  const events = new Map<string, number>(); // the event's id, and its bytes
  const videos = new Map<string, VideoBytes>(); // the same for the videos
  let next: Record<string, string> | undefined = {};
  while (next) {
    const page = await listVersions("", next);
    for (const { key, size } of page.versions) {
      bytes += size;
      const [folder, eventId, videoId, file] = key.split("/"); // see mediaKeys()
      if (!file) continue;
      const video = videos.get(videoId) ?? { uploads: 0, finished: 0 };
      video[folder === "uploads" ? "uploads" : "finished"] += size;
      videos.set(videoId, video);
      events.set(eventId, (events.get(eventId) ?? 0) + size);
    }
    next = page.next;
  }
  return { bytes, events, videos };
}

/** Deletes all files of an event for good: photos, clips and finished videos. Doing this twice is harmless. */
export async function deleteEventFiles(eventId: string) {
  await Promise.all([deleteFolder(`uploads/${eventId}/`), deleteFolder(`videos/${eventId}/`)]);
}

/** The same for one video of an event */
export async function deleteVideoFiles(eventId: string, videoId: string) {
  const folder = `${eventId}/${videoId}/`;
  await Promise.all([deleteFolder(`uploads/${folder}`), deleteFolder(`videos/${folder}`)]);
}

/** Deletes every file whose place begins with "folder", with all its versions. It can also be one file. */
export async function deleteFolder(folder: string) {
  // An empty name would mean the whole storage.
  if (!/^\w+\/[\w.-]+/.test(folder)) throw new Error(`This is not a folder: "${folder}"`);
  let next: Record<string, string> | undefined = {};
  while (next) {
    const page = await listVersions(folder, next);
    if (page.versions.length > 0) await deleteVersions(page.versions);
    next = page.next;
  }
}

type Version = { key: string; id: string; size: number };

async function listVersions(folder: string, from: Record<string, string>) {
  const query = { versions: "", prefix: folder, "max-keys": "1000", ...from };
  const answer = await askStorage(await sign("GET", "", 60, { query }));
  const text = await answer.text();
  if (!answer.ok) throw new Error(`The files can't be listed (${answer.status}): ${text}`);

  // A "delete marker" is what hides a deleted file. It has no size.
  const found = text.match(/<(Version|DeleteMarker)>[\s\S]+?<\/\1>/g) ?? [];
  const versions = found.map((one): Version => ({
    key: readXml(one, "Key"),
    id: readXml(one, "VersionId"),
    size: Number(readXml(one, "Size")),
  }));
  const isLast = readXml(text, "IsTruncated") !== "true";
  const next = {
    "key-marker": readXml(text, "NextKeyMarker"),
    "version-id-marker": readXml(text, "NextVersionIdMarker"),
  };
  return { versions, next: isLast ? undefined : next };
}

async function deleteVersions(versions: Version[]) {
  const list = versions.map(
    ({ key, id }) => `<Object><Key>${key}</Key><VersionId>${id}</VersionId></Object>`,
  );
  const body = `<Delete><Quiet>true</Quiet>${list.join("")}</Delete>`;
  const link = await sign("POST", "", 60, { query: { delete: "" } });
  const answer = await askStorage(link, {
    method: "POST",
    body,
    headers: { "Content-MD5": createHash("md5").update(body).digest("base64") },
    signal: AbortSignal.timeout(LONGEST_DELETE),
  });
  // The storage can say "200 OK" and still list files that it couldn't delete.
  const text = await answer.text();
  if (!answer.ok || text.includes("<Error>")) {
    throw new Error(`Files can't be deleted (${answer.status}): ${text.slice(0, 500)}`);
  }
}

/** The text between <name> and </name>. The storage writes "&" and quotes in a special way. */
const readXml = (xml: string, name: string) =>
  (new RegExp(`<${name}>(.*?)</${name}>`).exec(xml)?.[1] ?? "")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&");

const askStorage = (link: string, init?: RequestInit) =>
  fetch(link, { signal: AbortSignal.timeout(LONGEST_WAIT), ...init, cache: "no-store" });

type SignOptions = Pick<
  ConstructorParameters<typeof AwsV4Signer>[0],
  "headers" | "allHeaders" | "datetime"
> & { query?: Record<string, string> };

async function sign(
  method: "GET" | "PUT" | "POST" | "DELETE",
  key: string,
  seconds: number,
  { query = {}, ...options }: SignOptions = {},
) {
  const { S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = process.env;
  if (!S3_ENDPOINT || !S3_REGION || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) {
    throw new Error("The five S3_ values in frontend/.env.local are missing. See docs/storage.md.");
  }
  // Backblaze shows the endpoint without "https://".
  const endpoint = S3_ENDPOINT.includes("://") ? S3_ENDPOINT : `https://${S3_ENDPOINT}`;
  const url = new URL(`/${S3_BUCKET}/${key}`, endpoint);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value);
  url.searchParams.set("X-Amz-Expires", String(seconds));
  const signed = await new AwsV4Signer({
    ...options,
    method,
    url: url.href,
    service: "s3",
    region: S3_REGION,
    accessKeyId: S3_ACCESS_KEY_ID,
    secretAccessKey: S3_SECRET_ACCESS_KEY,
    signQuery: true,
  }).sign();
  // Spaces must be "%20". The library writes "+", which some storages read as a plus sign.
  return signed.url.href.replaceAll("+", "%20");
}
