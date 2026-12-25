import "server-only";
import { AwsV4Signer } from "aws4fetch";

// The private storage for photos and videos (Backblaze B2, see docs/storage.md). Files never pass through this
// website: the browser gets a link that allows exactly one thing, for a short time.
// The keys stay on the server. A link contains a signature made with them, never the secret key itself.

const UPLOAD_SECONDS = 10 * 60;
const VIEW_SECONDS = 60 * 60;
const LONGEST_WAIT = 5000; // milliseconds

/** Everything below "uploads/" is deleted after 30 days. scripts/setup-storage.mjs sets that rule. */
export function photoKeys(
  ids: { eventId: string; videoId: string; photoId: string },
  ending: string,
) {
  const start = `uploads/${ids.eventId}/${ids.videoId}/${ids.photoId}`;
  return { photo: `${start}.${ending}`, thumbnail: `${start}-small.jpg` };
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

/** The size and the first bytes of a stored file, or undefined if it isn't there. */
export async function readStart(key: string, bytes: number) {
  const answer = await fetch(await sign("GET", key, 60), {
    headers: { Range: `bytes=0-${bytes - 1}` },
    cache: "no-store",
    signal: AbortSignal.timeout(LONGEST_WAIT),
  });
  if (answer.status === 404) return undefined;
  if (!answer.ok) throw new Error(`The storage answered ${answer.status}: ${await answer.text()}`);
  // "bytes 0-63/123456": the number at the end is the size of the whole file.
  const size = Number(answer.headers.get("Content-Range")?.split("/")[1]);
  return { size, start: new Uint8Array(await answer.arrayBuffer()) };
}

async function sign(
  method: "GET" | "PUT",
  key: string,
  seconds: number,
  options?: Pick<
    ConstructorParameters<typeof AwsV4Signer>[0],
    "headers" | "allHeaders" | "datetime"
  >,
) {
  const { S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = process.env;
  if (!S3_ENDPOINT || !S3_REGION || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) {
    throw new Error("The five S3_ values in frontend/.env.local are missing. See docs/storage.md.");
  }
  // Backblaze shows the endpoint without "https://".
  const endpoint = S3_ENDPOINT.includes("://") ? S3_ENDPOINT : `https://${S3_ENDPOINT}`;
  const url = new URL(`/${S3_BUCKET}/${key}`, endpoint);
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
  return signed.url.href;
}
