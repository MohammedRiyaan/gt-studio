// Tells the server how much of a photo, clip or finished video this browser has loaded, for "Downloads today" on the
// Events page. The files come straight from the storage, so only the browser knows it. It is an estimate.

type Kind = "render" | "media";

const PIECES = 50; // A video is counted in fiftieths, so going back and watching a part again adds nothing.
const WAIT = 2000; // milliseconds. Loading goes on all the time, so what comes in between is sent together.

/** What was loaded since this page was opened: the pieces of each file, and how many the server knows about */
const files = new Map<string, { pieces: Set<number>; sent: number; isWaiting: boolean }>();

/**
 * For onProgress and onTimeUpdate of a <video>: adds the parts that the browser has loaded by now. Chrome loads a little
 * more than its last "progress" says, so one of the two isn't enough.
 */
export function countVideo(kind: Kind, id: string, { buffered, duration }: HTMLVideoElement) {
  if (!Number.isFinite(duration) || duration <= 0) return;
  const pieces: number[] = [];
  for (let i = 0; i < buffered.length; i++) {
    const end = Math.ceil((buffered.end(i) / duration) * PIECES);
    let piece = Math.floor((buffered.start(i) / duration) * PIECES);
    for (; piece < Math.min(end, PIECES); piece++) pieces.push(piece);
  }
  add(kind, id, pieces);
}

/** For onLoad of a full photo */
export const countPhoto = (id: string) => add("media", id, [...Array(PIECES).keys()]);

function add(kind: Kind, id: string, pieces: number[]) {
  const file = files.get(id) ?? { pieces: new Set<number>(), sent: 0, isWaiting: false };
  files.set(id, file);
  pieces.forEach((piece) => file.pieces.add(piece));
  if (file.isWaiting || file.pieces.size === file.sent) return;

  file.isWaiting = true;
  setTimeout(() => {
    file.isWaiting = false;
    const share = (file.pieces.size - file.sent) / PIECES;
    file.sent = file.pieces.size;
    // "keepalive": it still arrives if somebody leaves the page now. If it fails, only the estimate is a bit too low.
    fetch("/api/downloads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, id, share }),
      keepalive: true,
    }).catch(() => {});
  }, WAIT);
}
