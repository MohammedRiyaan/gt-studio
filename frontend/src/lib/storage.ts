import "server-only";
import { AwsV4Signer } from "aws4fetch";

// The private storage for photos and videos (Backblaze B2, see docs/storage.md). Files never pass through this
// website: the browser gets a link that allows exactly one thing, for a short time.
// The keys stay on the server. A link contains a signature made with them, never the secret key itself.

const UPLOAD_SECONDS = 10 * 60;
const VIEW_SECONDS = 60 * 60;
const DOWNLOAD_SECONDS = 15 * 60; // to begin or continue a download. One that is running goes on.
const LONGEST_WAIT = 10_000; // milliseconds. Joining the parts of a clip can take a few seconds.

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
  if (!answer.ok) throw new Error(`The storage answered ${answer.status}: ${await answer.text()}`);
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

const askStorage = (link: string, init?: RequestInit) =>
  fetch(link, { ...init, cache: "no-store", signal: AbortSignal.timeout(LONGEST_WAIT) });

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
