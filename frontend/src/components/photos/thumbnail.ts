import { keepTrying } from "./keep-trying";

// Makes a small picture of a photo on the phone, so the website never has to load the full photos.

const LONG_EDGE = 400; // pixels

let queue: Promise<unknown> = Promise.resolve();
let heicWorker: Promise<Worker> | undefined;

/** One photo at a time, because an open photo needs a lot of memory. Undefined if the photo can't be read here. */
export function makeThumbnail(file: File, isHeic: boolean): Promise<Blob | undefined> {
  const thumbnail = queue
    // Safari reads HEIC like any other photo. Other browsers fail quickly, and then our own reader takes over.
    .then(() => drawSmall(file).catch(() => (isHeic ? readHeic(file) : undefined)))
    .catch(() => undefined);
  queue = thumbnail;
  return thumbnail;
}

/** Gives the memory of the HEIC reader back. It starts again by itself when it is needed. */
export function closeHeicReader() {
  heicWorker?.then((worker) => worker.terminate()).catch(() => {});
  heicWorker = undefined;
}

async function drawSmall(file: File) {
  const address = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    // The browser has already turned the photo the right way up.
    const scale = Math.min(1, LONG_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d")!;
    context.fillStyle = "white"; // Behind the see-through parts of a PNG, which would turn black in a JPG
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("No picture"))),
        "image/jpeg",
        0.8,
      ),
    );
  } finally {
    URL.revokeObjectURL(address);
  }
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
