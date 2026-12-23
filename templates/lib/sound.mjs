// Makes the sound of a video with FFmpeg: the music, and the clip's own sound on top of it.
import { run } from "./media.mjs";

const LOUDNESS = -16; //      a common loudness for social videos (in LUFS)
const MUSIC_UNDER_CLIP = 0.14; // the music's volume while the clip is heard (1 = full), so speech stays clear
const NEARLY_SILENT = -45; // a clip quieter than this has nothing worth hearing (in LUFS)
const MOST_BOOST = 15; //     a quiet clip is turned up by at most this many dB, or its background noise gets loud

/**
 * Writes one sound file with the length of the whole video.
 * "times" says when the clip starts and when the ending begins to cover it (see reelTimes in reel/scenes.mjs).
 * Gives back true if the clip's own sound is used. A clip without sound gets only the music, at full volume.
 */
export function makeSoundtrack(music, clipFile, times, output) {
  const { total, clipStart, clipLength, doorTime, endingStart } = times;

  const musicLength = Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", music.file]).out);
  if (musicLength - music.start < total) {
    throw new Error(
      `The music is too short: ${(musicLength - music.start).toFixed(1)} s are left after "start", and the video needs ${total.toFixed(1)} s.`,
    );
  }

  // Tracks and clips differ a lot in loudness, so each is measured first, then turned up or down as a whole.
  const musicPart = ["-ss", String(music.start), "-t", String(total), "-i", music.file];
  const musicSound = measure(musicPart);
  if (!musicSound) throw new Error(`This part of the music is silent: ${music.file}`);
  const musicGain = Math.min(LOUDNESS - musicSound.loudness, -1.5 - musicSound.peak);
  const musicFilters = [
    "aformat=sample_rates=48000:channel_layouts=stereo",
    `volume=${musicGain.toFixed(2)}dB`,
    "afade=t=in:d=0.5",
    `afade=t=out:st=${total - 2}:d=2`,
  ];

  const clipSound = hasSound(clipFile) ? measure(["-t", String(clipLength), "-i", clipFile]) : null;
  if (!clipSound || clipSound.loudness < NEARLY_SILENT) {
    run("ffmpeg", ["-y", "-v", "error", ...musicPart, "-map", "0:a:0", "-af", musicFilters.join(","), output]);
    return false;
  }

  // The music goes down once the doorway is open, and comes back while the ending rises.
  const down = clipStart + doorTime;
  const up = endingStart;
  const low = MUSIC_UNDER_CLIP;
  const step = `(1-${low})/${doorTime}`;
  const level = `if(lt(t,${up}),max(${low},min(1,1-(t-${down})*${step})),min(1,${low}+(t-${up})*${step}))`;

  const clipGain = Math.min(LOUDNESS - clipSound.loudness, MOST_BOOST);
  const clipFilters = [
    // If the sound starts a moment after the picture, this adds the missing silence, so lips stay in step.
    "aresample=48000:async=1:first_pts=0",
    "aformat=channel_layouts=stereo",
    `atrim=end=${clipLength}`,
    `volume=${clipGain.toFixed(2)}dB`,
    `afade=t=in:d=${doorTime}`,
    `afade=t=out:st=${endingStart - clipStart}:d=${doorTime}`,
    `adelay=${Math.round(clipStart * 1000)}:all=1`,
    "apad",
  ];

  const filter =
    // Small blocks (asetnsamples) make the volume glide instead of moving in steps.
    `[0:a:0]${musicFilters.join(",")},asetnsamples=64,volume='${level}':eval=frame[music];` +
    `[1:a:0]${clipFilters.join(",")}[clip];` +
    // The limiter holds back sudden peaks, such as clapping close to the phone.
    `[music][clip]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.8:level=false:latency=true[out]`;
  run("ffmpeg", ["-y", "-v", "error", ...musicPart, "-i", clipFile, "-filter_complex", filter, "-map", "[out]", output]);
  return true;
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
