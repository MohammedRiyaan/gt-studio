// Prepares clips and music with FFmpeg, so the templates always get files in one known shape.
import { spawnSync } from "node:child_process";

export const FPS = 30;

/** Runs FFmpeg or FFprobe and gives back what it printed. */
function run(program, args) {
  const result = spawnSync(program, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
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

  const turn = Math.abs(video.side_data_list?.find((data) => data.rotation !== undefined)?.rotation ?? 0);
  // A few cameras store pixels that are not square. This ratio is 1 for normal ones.
  const [across, down] = (video.sample_aspect_ratio ?? "1:1").split(":").map(Number);
  const storedWidth = video.width * (across && down ? across / down : 1);
  const [width, height] = turn % 180 === 90 ? [video.height, storedWidth] : [storedWidth, video.height];
  return { width, height, duration: Number(video.duration ?? info.format.duration) };
}

/**
 * Makes a clip that exactly fills the frame, at 30 frames a second and without sound. It is never stretched:
 * - "fill": the clip has nearly the frame's shape, so it fills the frame and only thin edges are cut off.
 * - "fit":  any other shape (a sideways clip) is shown whole, on a blurred copy of itself. A layer of
 *   navy over the copy keeps white text readable, even when the clip is very bright.
 * FFmpeg turns upright phone clips the right way by itself.
 */
export function prepareClip(file, output, frame) {
  const clip = probeClip(file);
  const shape = clip.width / clip.height;
  const frameShape = frame.width / frame.height;
  // How much of the picture would be lost if it filled the frame?
  const lost = 1 - Math.min(shape / frameShape, frameShape / shape);
  const layout = lost <= 0.15 ? "fill" : "fit";

  const size = `${frame.width}:${frame.height}`;
  const squarePixels = "scale=trunc(iw*sar/2)*2:ih,setsar=1";
  const cover = `scale=${size}:force_original_aspect_ratio=increase:flags=lanczos,crop=${size}`;
  // One standard way of storing colours (BT.709), so the browser shows them correctly.
  const colours = "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p";
  const colourLabels = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];
  // The blurred copy is made very small first. That is much faster, and it looks the same.
  const small = `${frame.width / 8}:${frame.height / 8}`;
  const filter =
    layout === "fill"
      ? `[0:v]fps=${FPS},${squarePixels},${cover},${colours}[out]`
      : `[0:v]fps=${FPS},${squarePixels},split[a][b];` +
        `[a]scale=${small}:force_original_aspect_ratio=increase,crop=${small},gblur=sigma=5,` +
        `scale=${size}:flags=bicubic,drawbox=t=fill:c=0x031835@0.65[back];` +
        `[b]scale=${size}:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos[front];` +
        `[back][front]overlay=(W-w)/2:(H-h)/2,${colours}[out]`;

  run("ffmpeg", [
    ...["-y", "-v", "error", "-i", file, "-filter_complex", filter, "-map", "[out]", "-an"],
    // A full picture every second lets HyperFrames jump to any moment quickly.
    ...["-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-g", String(FPS), ...colourLabels],
    ...["-movflags", "+faststart", output],
  ]);

  // The first picture is shown in the doorway while the title is on screen. It is a PNG because a JPG
  // would come out in slightly different colours than the clip.
  run("ffmpeg", ["-y", "-v", "error", "-i", output, "-frames:v", "1", output.replace(/\.mp4$/, ".png")]);

  const frames = Math.round(probeClip(output).duration * FPS);
  const pictureHeight = layout === "fill" ? frame.height : Math.min(frame.height, frame.width / shape);
  return { layout, duration: frames / FPS, top: Math.round((frame.height - pictureHeight) / 2) };
}

/** Cuts the music to length, with an even loudness and a soft start and end. */
export function prepareMusic({ file, start }, output, seconds) {
  const FADE_IN = 0.5;
  const FADE_OUT = 2;

  const available = Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).out);
  if (available - start < seconds) {
    throw new Error(
      `The music is too short: ${(available - start).toFixed(1)} s are left after "start", and the video needs ${seconds.toFixed(1)} s.`,
    );
  }

  // Tracks differ a lot in loudness. Measure this part first, then turn it up or down as a whole.
  const part = ["-ss", String(start), "-t", String(seconds), "-i", file];
  const { log } = run("ffmpeg", ["-hide_banner", ...part, "-af", "loudnorm=print_format=json", "-f", "null", "-"]);
  const measured = JSON.parse(log.slice(log.lastIndexOf("{"), log.lastIndexOf("}") + 1));
  // -16 LUFS is a common loudness for social videos. Peaks stay under -1.5 dB, so nothing crackles.
  const gain = Math.min(-16 - measured.input_i, -1.5 - measured.input_tp);
  if (!Number.isFinite(gain)) throw new Error(`This part of the music is silent: ${file}`);

  const filters = [
    `volume=${gain.toFixed(2)}dB`,
    `afade=t=in:d=${FADE_IN}`,
    `afade=t=out:st=${seconds - FADE_OUT}:d=${FADE_OUT}`,
  ];
  run("ffmpeg", ["-y", "-v", "error", ...part, "-vn", "-af", filters.join(","), "-ar", "48000", "-ac", "2", output]);
}
