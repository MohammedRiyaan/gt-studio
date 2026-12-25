// Makes the sound of a video with FFmpeg: the music, and the clips' own sound on top of it.
import { dirname, join } from "node:path";
import { round } from "./page.mjs";
import { piece, run } from "./media.mjs";

const LOUDNESS = -16; //      a common loudness for social videos (in LUFS)
const MUSIC_UNDER_CLIP = 0.14; // the music's volume while a clip is heard (1 = full), so speech stays clear
const NEARLY_SILENT = -45; // a clip quieter than this has nothing worth hearing (in LUFS)
const MOST_BOOST = 15; //     a quiet clip is turned up by at most this many dB, or its background noise gets loud
const SHORT_BREAK = 2.5; //   between clips closer together than this (seconds), the music stays low
const REPEAT_BLEND = 0.08; // when the music repeats, the end and the new beginning overlap this long (seconds)

/**
 * Writes one sound file with the length of the whole video. "music" is null for a video without music.
 *
 * "clips" lists the clips in the video, in order:
 *   file, from   the clip, and where in it to begin
 *   start, end   when it is heard in the video. It fades in after "start" and out before "end"
 *   fade         how long those fades take
 *
 * Gives back how many clips are heard. Clips without sound (or almost none) don't make the music go down.
 */
export function makeSoundtrack(music, clips, total, output) {
  const folder = dirname(output);

  // Without music, silence takes its place, so the rest works in the same way.
  const track = music ? longEnoughMusic(music, total, folder) : ["-f", "lavfi", "-t", String(total), "-i", "anullsrc=r=48000:cl=stereo"];
  // Tracks and clips differ a lot in loudness, so each is measured first, then turned up or down as a whole.
  const musicGain = music ? findMusicGain(track, music.file) : 0;
  const musicFilters = [
    "aformat=sample_rates=48000:channel_layouts=stereo",
    `volume=${musicGain.toFixed(2)}dB`,
    "afade=t=in:d=0.5",
    `afade=t=out:st=${round(total - 2)}:d=2`,
  ];

  // Each clip that has sound becomes its own small sound file.
  const heard = [];
  for (const clip of clips) {
    const { file, from, start, end, fade } = clip;
    const source = [...piece(from, round(end - start)), "-i", file];
    const sound = hasSound(file) ? measure(source) : null;
    if (!sound || sound.loudness < NEARLY_SILENT) continue;

    const filters = [
      // If the sound starts a moment after the picture, this adds the missing silence, so lips stay in step.
      "aresample=48000:async=1:first_pts=0",
      "aformat=channel_layouts=stereo",
      `volume=${Math.min(LOUDNESS - sound.loudness, MOST_BOOST).toFixed(2)}dB`,
      `afade=t=in:d=${fade}`,
      `afade=t=out:st=${round(end - start - fade)}:d=${fade}`,
    ];
    const name = `heard-${heard.length}.wav`;
    run("ffmpeg", ["-y", "-v", "error", ...source, "-map", "0:a:0", "-af", filters.join(","), join(folder, name)]);
    heard.push({ ...clip, name });
  }
  if (heard.length === 0) {
    run("ffmpeg", ["-y", "-v", "error", ...track, "-map", "0:a:0", "-af", musicFilters.join(","), output]);
    return 0;
  }

  const filter =
    // Small blocks (asetnsamples) make the volume glide instead of moving in steps.
    `[0:a:0]${musicFilters.join(",")},asetnsamples=64,volume='${musicLevel(heard)}':eval=frame[music];` +
    heard.map(({ start }, i) => `[${i + 1}]adelay=${Math.round(start * 1000)}:all=1[c${i}];`).join("") +
    `[music]${heard.map((_, i) => `[c${i}]`).join("")}amix=inputs=${heard.length + 1}:normalize=0:duration=first,` +
    // The limiter holds back sudden peaks, such as clapping close to the phone.
    `alimiter=limit=0.8:level=false:latency=true[out]`;
  // Working inside the folder keeps the file names short: Windows limits how long a command can be.
  const inputs = heard.flatMap(({ name }) => ["-i", name]);
  run("ffmpeg", ["-y", "-v", "error", ...track, ...inputs, "-filter_complex", filter, "-map", "[out]", output], folder);
  return heard.length;
}

/** By how many dB the music is turned up or down. */
function findMusicGain(track, file) {
  const sound = measure(track);
  if (!sound) throw new Error(`This part of the music is silent: ${file}`);
  return Math.min(LOUDNESS - sound.loudness, -1.5 - sound.peak);
}

/** FFmpeg's volume formula for the music: down once a clip is in view, and back up while the next scene arrives. */
function musicLevel(heard) {
  const quiet = [];
  for (const { start, end, fade } of heard) {
    const last = quiet.at(-1);
    if (last && start - last.end < SHORT_BREAK) Object.assign(last, { end, fadeUp: fade });
    else quiet.push({ start, end, fadeDown: fade, fadeUp: fade });
  }
  const low = MUSIC_UNDER_CLIP;
  return quiet
    .map(({ start, end, fadeDown, fadeUp }) => {
      const up = round(end - fadeUp);
      const goingDown = `max(${low},min(1,1-(t-${round(start + fadeDown)})*(1-${low})/${fadeDown}))`;
      return `if(lt(t,${up}),${goingDown},min(1,${low}+(t-${up})*(1-${low})/${fadeUp}))`;
    })
    .join("*");
}

/** FFmpeg options that read exactly "total" seconds of music. If the track is too short, its middle part repeats. */
function longEnoughMusic({ file, start, repeatFrom, repeatTo }, total, folder) {
  const length = Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).out);
  const to = Math.min(repeatTo ?? length, length);
  if (total <= to - start) return [...piece(start, total), "-i", file];

  const from = Math.max(repeatFrom, REPEAT_BLEND);
  if (to - from < 10 || to - start < 10) throw new Error(`The part of the music that can repeat is shorter than 10 s: ${file}`);
  const times = Math.ceil((total - (to - start)) / (to - from));
  // Every repeat begins a moment early and blends into the end before it, so the beat goes on exactly in time.
  const repeat = [...piece(from - REPEAT_BLEND, to - from + REPEAT_BLEND), "-i", file];
  const blends = Array.from({ length: times }, (_, i) => `[${i ? `m${i}` : 0}][${i + 1}]acrossfade=d=${REPEAT_BLEND}:c1=qsin:c2=qsin[m${i + 1}]`);

  const longer = join(folder, "music.wav");
  run("ffmpeg", [
    ...["-y", "-v", "error", ...piece(start, to - start), "-i", file],
    ...Array(times).fill(repeat).flat(),
    ...["-filter_complex", blends.join(";"), "-map", `[m${times}]`, longer],
  ]);
  return [...piece(0, total), "-i", longer];
}

function hasSound(file) {
  return run("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=index", "-of", "csv=p=0", file]).out.trim() !== "";
}

/** How loud a sound is overall, and its highest peak. Gives back null for complete silence. */
function measure(input) {
  const { log } = run("ffmpeg", ["-hide_banner", ...input, "-map", "0:a:0", "-af", "loudnorm=print_format=json", "-f", "null", "-"]);
  const result = JSON.parse(log.slice(log.lastIndexOf("{"), log.lastIndexOf("}") + 1));
  const loudness = Number(result.input_i);
  return Number.isFinite(loudness) ? { loudness, peak: Number(result.input_tp) } : null;
}
