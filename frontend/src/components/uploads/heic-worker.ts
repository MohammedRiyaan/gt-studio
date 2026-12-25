import startLibheif from "libheif-js/libheif-wasm/libheif-bundle.mjs";

// Reads HEIC photos in browsers that can't do it themselves (all except Safari). It takes a second or two for each
// photo, so it runs in the background, where it can't freeze the page. The library is large and is only loaded
// when it is needed. Gets { file, longEdge }, and answers with the small picture, or nothing if it can't be read.

const libheif = startLibheif();
postMessage("ready");

addEventListener("message", async ({ data }: MessageEvent<{ file: File; longEdge: number }>) => {
  try {
    postMessage(await shrink(data.file, data.longEdge));
  } catch {
    postMessage(undefined);
  }
});

async function shrink(file: File, longEdge: number) {
  const decoder = new libheif.HeifDecoder();
  const images = decoder.decode(new Uint8Array(await file.arrayBuffer()));
  try {
    const image = images.find((one) => one.is_primary()) ?? images[0];
    const full = new ImageData(image.get_width(), image.get_height());
    await new Promise<void>((resolve, reject) =>
      image.display(full, (result) => (result ? resolve() : reject(new Error("Not readable")))),
    );

    const scale = Math.min(1, longEdge / Math.max(full.width, full.height));
    const width = Math.max(1, Math.round(full.width * scale));
    const height = Math.max(1, Math.round(full.height * scale));
    const small = await createImageBitmap(full, {
      resizeWidth: width,
      resizeHeight: height,
      resizeQuality: "medium",
    });
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext("2d")!.drawImage(small, 0, 0);
    return await canvas.convertToBlob({ type: "image/jpeg", quality: 0.8 });
  } finally {
    images.forEach((image) => image.free()); // A photo needs about 50 MB of memory while it is open
  }
}
