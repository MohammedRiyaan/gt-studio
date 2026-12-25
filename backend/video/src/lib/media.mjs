// Prepares clips and photos with FFmpeg, so the templates always get files in one known shape. The sound is in sound.mjs.
import { spawnSync } from "node:child_process";

export const FPS = 30;

/** Runs FFmpeg or FFprobe and gives back what it printed. "cwd" is the folder it works in (optional). */
export function run(program, args, cwd) {
  const result = spawnSync(program, args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (result.error) throw new Error(`${program} could not start. Is FFmpeg installed? (${result.error.message})`);
  if (result.status !== 0) throw new Error(`${program} failed:\n${result.stderr.trim().split("\n").slice(-5).join("\n")}`);
  return { out: result.stdout, log: result.stderr };
}

/** Length and size of a clip, as a person sees it (phones store upright clips lying down, plus a "turn me" note). */
export function probeClip(file) {
  const info = JSON.parse(
    run("ffprobe", ["-v", "error", "-of", "json", "-show_format", "-show_streams", "-select_streams", "v:0", file]).out,
  );
  const video = info.streams[0];
  if (!video) throw new Error(`This file has no video in it: ${file}`);

  // A few cameras store pixels that are not square. This ratio is 1 for normal ones.
  const [across, down] = (video.sample_aspect_ratio ?? "1:1").split(":").map(Number);
  const storedWidth = video.width * (across && down ? across / down : 1);
  return { ...turned(storedWidth, video.height, video), duration: Number(video.duration ?? info.format.duration) };
}

/** Size of a photo, as a person sees it. Cameras note a turn in photos too, but inside the picture itself. */
export function probePhoto(file) {
  const args = ["-v", "error", "-of", "json", "-show_frames", "-read_intervals", "%+#1", "-select_streams", "v:0", file];
  const picture = JSON.parse(run("ffprobe", args).out).frames?.[0];
  if (!picture) throw new Error(`This photo can't be read: ${file}`);
  return turned(picture.width, picture.height, picture);
}

function turned(width, height, info) {
  const turn = Math.abs(info.side_data_list?.find((data) => data.rotation !== undefined)?.rotation ?? 0);
  return turn % 180 === 90 ? { width: height, height: width } : { width, height };
}

/**
 * How a picture is placed in a frame. It is never stretched:
 * - "fill": it has nearly the frame's shape, so it fills the frame and only thin edges are cut off.
 * - "fit":  any other shape is shown whole, on a blurred copy of itself.
 */
export function chooseLayout(picture, frame) {
  const shape = picture.width / picture.height;
  const frameShape = frame.width / frame.height;
  // How much of the picture would be lost if it filled the frame?
  const lost = 1 - Math.min(shape / frameShape, frameShape / shape);
  return lost <= 0.15 ? "fill" : "fit";
}

/** Filter: fills the size completely and cuts off what sticks out. */
const cover = ({ width, height }) =>
  `scale=${width}:${height}:force_original_aspect_ratio=increase:flags=lanczos,crop=${width}:${height}`;

/** Filter: a blurred copy under a layer of navy, which keeps white text readable even when the picture is very bright. */
const blurredCopy = ({ width, height }) => {
  // The copy is made very small first. That is much faster, and it looks the same.
  const small = `${Math.round(width / 8)}:${Math.round(height / 8)}`;
  return (
    `scale=${small}:force_original_aspect_ratio=increase,crop=${small},gblur=sigma=5,` +
    `scale=${width}:${height}:flags=bicubic,drawbox=t=fill:c=0x031835@0.65`
  );
};

/** A size in whole, even pixels (videos need even numbers), made smaller for a preview. */
const scaled = ({ width, height }, scale) => ({
  width: Math.round((width * scale) / 2) * 2,
  height: Math.round((height * scale) / 2) * 2,
});

/**
 * Makes a clip that exactly fills the frame, at 30 frames a second and without sound.
 * Options: "start" and "length" pick a piece of the clip, "scale" makes it smaller for a preview.
 * FFmpeg turns upright phone clips the right way by itself.
 */
export function prepareClip(file, output, frame, { start = 0, length, scale = 1 } = {}) {
  const clip = probeClip(file);
  const layout = chooseLayout(clip, frame);
  const size = scaled(frame, scale);

  const squarePixels = "scale=trunc(iw*sar/2)*2:ih,setsar=1";
  // One standard way of storing colours (BT.709), so the browser shows them correctly.
  // "setsar" says that the pixels are square. Without it, the browser shows some clips a few pixels too small.
  const colours = "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1";
  const colourLabels = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];
  const filter =
    layout === "fill"
      ? `[0:v]fps=${FPS}:start_time=0,${squarePixels},${cover(size)},${colours}[out]`
      : `[0:v]fps=${FPS}:start_time=0,${squarePixels},split[a][b];` +
        `[a]${blurredCopy(size)}[back];` +
        `[b]scale=${size.width}:${size.height}:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos[front];` +
        `[back][front]overlay=(W-w)/2:(H-h)/2,${colours}[out]`;

  run("ffmpeg", [
    ...["-y", "-v", "error", ...piece(start, length), "-i", file, "-filter_complex", filter, "-map", "[out]", "-an"],
    // A full picture every second lets HyperFrames jump to any moment quickly.
    ...["-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-g", String(FPS), ...colourLabels],
    ...["-movflags", "+faststart", output],
  ]);

  const frames = Math.round(probeClip(output).duration * FPS);
  const pictureHeight = layout === "fill" ? frame.height : Math.min(frame.height, (frame.width * clip.height) / clip.width);
  return { layout, duration: frames / FPS, top: Math.round((frame.height - pictureHeight) / 2) };
}

/**
 * Saves a prepared clip's first picture beside it. It is shown in the doorway while the title is on screen.
 * It is a PNG because a JPG would come out in slightly different colours than the clip.
 */
export function saveFirstPicture(clip) {
  run("ffmpeg", ["-y", "-v", "error", "-i", clip, "-frames:v", "1", clip.replace(/\.mp4$/, ".png")]);
}

/** FFmpeg options that read only one piece of a file. */
export function piece(start, length) {
  return [...(start ? ["-ss", String(start)] : []), ...(length ? ["-t", String(length)] : [])];
}

/** Makes a photo in exactly the size it is shown at. Big photos would make the browser slow and use a lot of memory. */
export function preparePhoto(file, output, box, scale = 1) {
  run("ffmpeg", ["-y", "-v", "error", "-i", file, "-vf", cover(scaled(box, scale)), "-frames:v", "1", "-q:v", "2", output]);
}

/** Makes the blurred copy of a photo that fills the frame behind it. */
export function prepareBackground(file, output, frame, scale = 1) {
  run("ffmpeg", ["-y", "-v", "error", "-i", file, "-vf", blurredCopy(scaled(frame, scale)), "-frames:v", "1", "-q:v", "3", output]);
}
