import { type ClipType, isClipType } from "@/lib/clip-rules";
import type { PhotoType } from "@/lib/photo-rules";
import { keepTrying } from "./keep-trying";

// Makes a small picture of a photo or clip on the phone, so the website never has to load the full files to show them.

const LONG_EDGE = 400; // pixels
const LONGEST_WAIT = 10_000; // milliseconds, for each step of opening a clip

let queue: Promise<unknown> = Promise.resolve();
let heicWorker: Promise<Worker> | undefined;

/** One file at a time, because an open photo needs a lot of memory. Undefined if the file can't be read here. */
export function makeThumbnail(file: File, type: PhotoType | ClipType): Promise<Blob | undefined> {
  const thumbnail = queue.then(() => draw(file, type)).catch(() => undefined);
  queue = thumbnail;
  return thumbnail;
}

async function draw(file: File, type: PhotoType | ClipType) {
  if (isClipType(type)) return drawClip(file);
  if (type !== "image/heic") return drawPhoto(file);
  // Safari reads HEIC like any other photo. Other browsers fail quickly, and then our own reader takes over.
  return drawPhoto(file).catch(() => readHeic(file));
}

/** Gives the memory of the HEIC reader back. It starts again by itself when it is needed. */
export function closeHeicReader() {
  heicWorker?.then((worker) => worker.terminate()).catch(() => {});
  heicWorker = undefined;
}

async function drawPhoto(file: File) {
  const address = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    // The browser has already turned the photo the right way up.
    return await drawSmall(image, image.naturalWidth, image.naturalHeight);
  } finally {
    URL.revokeObjectURL(address);
  }
}

/** Takes the picture 1 second after the start, because the first one is often dark or shaky. */
async function drawClip(file: File) {
  const address = URL.createObjectURL(file);
  const video = document.createElement("video");
  try {
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = address;
    await waitFor(video, "loadedmetadata");
    // "seeked" can come before the picture is there, and a drawing would then be white. A page in the background gets
    // no message about pictures, so it only waits a second.
    const picture = new Promise((resolve) => {
      video.requestVideoFrameCallback(resolve);
      video.addEventListener("seeked", () => setTimeout(resolve, 1000), { once: true });
    });
    video.currentTime = 1;
    await waitFor(video, "seeked");
    await picture;
    // Without a width there is only sound: this browser can't show the clip's format.
    if (!video.videoWidth) return;
    return await drawSmall(video, video.videoWidth, video.videoHeight);
  } finally {
    // Gives the memory back right away
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(address);
  }
}

const waitFor = (video: HTMLVideoElement, event: string) =>
  new Promise<void>((resolve, reject) => {
    video.addEventListener(event, () => resolve(), { once: true });
    video.addEventListener("error", () => reject(new Error("The clip can't be opened.")), {
      once: true,
    });
    setTimeout(() => reject(new Error("The clip doesn't open.")), LONGEST_WAIT);
  });

async function drawSmall(source: CanvasImageSource, fullWidth: number, fullHeight: number) {
  const scale = Math.min(1, LONG_EDGE / Math.max(fullWidth, fullHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(fullWidth * scale));
  canvas.height = Math.max(1, Math.round(fullHeight * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "white"; // Behind the see-through parts of a PNG, which would turn black in a JPG
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("No picture"))),
      "image/jpeg",
      0.8,
    ),
  );
}

async function readHeic(file: File) {
  heicWorker ??= keepTrying(startHeicWorker);
  const worker = await heicWorker.catch((error) => {
    heicWorker = undefined; // The next photo may try to load it again.
    throw error;
  });
  return new Promise<Blob | undefined>((resolve) => {
    worker.onmessage = ({ data }) => resolve(data);
    worker.onerror = () => {
      resolve(undefined);
      closeHeicReader(); // It crashed, so the next photo gets a new one.
    };
    worker.postMessage({ file, longEdge: LONG_EDGE });
  });
}

/** Loading it needs the internet, so this can fail. */
function startHeicWorker() {
  return new Promise<Worker>((resolve, reject) => {
    const worker = new Worker(new URL("./heic-worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = () => resolve(worker);
    worker.onerror = () => {
      worker.terminate();
      reject(new Error("The HEIC reader couldn't be loaded."));
    };
  });
}
