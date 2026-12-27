"use client";

import { Pause, Play } from "lucide-react";
import { type CSSProperties, useEffect, useEffectEvent, useRef, useState } from "react";
import { countVideo } from "@/components/count-downloads";
import { FormBody } from "@/components/forms/form-body";
import { useForm } from "@/components/forms/use-form";
import { useLeave } from "@/components/forms/use-leave";
import { useLoadProblem, useNewLinks } from "@/components/load-problem";
import { Button } from "@/components/ui/button";
import { SHORTEST_CLIP } from "@/lib/clip-rules";
import { editClip } from "@/lib/event-actions";
import type { Media } from "@/lib/videos";

/** Chooses which part of a clip a video uses, and if the clip's own sound is heard. The uploaded file stays as it is. */
export function ClipForm({
  videoId,
  clip,
  videoPage,
}: {
  videoId: string;
  clip: Media;
  videoPage: string;
}) {
  const leave = useLeave();
  const form = useForm(
    () => undefined, // The sliders can't be set to something wrong. The server checks it again.
    (data) => editClip(videoId, clip.id, data),
    () => leave(videoPage, "Clip saved. The next render uses it."),
  );
  return (
    <FormBody form={form} submitLabel="Save clip" busyLabel="Saving" cancelHref={videoPage}>
      <ClipFields clip={clip} />
    </FormBody>
  );
}

function ClipFields({ clip }: { clip: Media }) {
  const length = clip.seconds!;
  const player = useRef<HTMLVideoElement>(null);
  const [start, setStart] = useState(clip.trim?.start ?? 0);
  const [end, setEnd] = useState(clip.trim?.end ?? length);
  const [hasSound, setHasSound] = useState(!clip.isMuted);
  /** Playing only the chosen part, so the player stops at its end */
  const [isPlayingPart, setIsPlayingPart] = useState(false);
  const getNewLinks = useNewLinks();
  const { message, explain } = useLoadProblem(clip.link, "This browser can't play the clip.");
  const canCut = length > SHORTEST_CLIP;
  const isWhole = start === 0 && end === length;

  function handleError() {
    explain();
    getNewLinks();
  }

  // The clip can fail while the page is still being prepared, before "onError" below is listening.
  const checkForError = useEffectEvent(() => {
    if (player.current?.error) handleError();
  });
  useEffect(() => checkForError(), []);

  /** Moves one end, but never closer to the other one than the shortest clip. The player shows the picture there. */
  function moveTo(which: "start" | "end", wanted: number) {
    const time =
      which === "start"
        ? Math.max(0, Math.min(wanted, end - SHORTEST_CLIP))
        : Math.min(length, Math.max(wanted, start + SHORTEST_CLIP));
    const rounded = Math.round(time * 100) / 100;
    if (which === "start") setStart(rounded);
    else setEnd(rounded);
    player.current?.pause();
    if (player.current) player.current.currentTime = rounded;
  }

  function playPart() {
    const video = player.current!;
    if (isPlayingPart) return video.pause();
    video.currentTime = start;
    video.play().then(
      () => setIsPlayingPart(true),
      () => {}, // It was stopped before it began. A clip that can't be played has its own message.
    );
  }

  return (
    <>
      <div>
        {message ? (
          <p role="alert" className="rounded-control bg-hover p-4">
            {message} You can still choose the part by its times.
          </p>
        ) : (
          <video
            ref={player}
            src={clip.link}
            poster={clip.thumbnail}
            aria-label={clip.name}
            controls
            playsInline
            preload="metadata"
            muted={!hasSound}
            onError={handleError}
            onProgress={({ currentTarget }) => countVideo("media", clip.id, currentTarget)}
            onPause={() => setIsPlayingPart(false)}
            onTimeUpdate={({ currentTarget }) => {
              countVideo("media", clip.id, currentTarget);
              if (isPlayingPart && currentTarget.currentTime >= end) currentTarget.pause();
            }}
            className="max-h-[55dvh] w-full rounded-control bg-navy object-contain"
          />
        )}
      </div>

      <fieldset>
        <legend className="font-medium">Part to use</legend>
        <div
          className="trimmer mt-3"
          style={
            {
              "--from": start / length,
              "--to": end / length,
              backgroundImage: clip.thumbnail && `url("${clip.thumbnail}")`,
            } as CSSProperties
          }
        >
          <span aria-hidden="true" className="chosen" />
          {(["start", "end"] as const).map((which) => {
            const time = which === "start" ? start : end;
            return (
              <input
                key={which}
                type="range"
                aria-label={which === "start" ? "Start of the clip" : "End of the clip"}
                aria-valuetext={`${formatTime(time)} of ${formatTime(length)}`}
                min={0}
                max={length}
                step="any"
                value={time}
                disabled={!canCut}
                onChange={({ target }) => moveTo(which, Number(target.value))}
                onKeyDown={(event) => {
                  const step = STEPS[event.key];
                  if (!step) return;
                  event.preventDefault();
                  moveTo(which, time + step);
                }}
                // At the right end of the bar, both handles lie on top of each other. The start must be the one that
                // can be taken, because only that one can still move.
                className={which === "start" && start > length / 2 ? "z-2" : "z-1"}
              />
            );
          })}
        </div>
        {/* These go to the server. The sliders above have no name, so they don't. */}
        <input type="hidden" name="start" value={start} />
        <input type="hidden" name="end" value={end} />
        <p role="status" className="mt-3 flex flex-wrap justify-between gap-x-4 tabular-nums">
          <span>
            {formatTime(start)} to {formatTime(end)}
          </span>
          <span className="text-muted">
            {isWhole ? "The whole clip" : `${formatTime(end - start)} of ${formatTime(length)}`}
          </span>
        </p>
        {canCut ? (
          <div className="mt-3 grid grid-cols-2 gap-3 *:first:col-span-full *:last:even:col-span-full sm:flex sm:flex-wrap">
            {!message && (
              <>
                <Button
                  variant="secondary"
                  onClick={playPart}
                  icon={isPlayingPart ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
                >
                  {isPlayingPart ? "Stop" : "Play this part"}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => moveTo("start", player.current!.currentTime)}
                >
                  Start here
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => moveTo("end", player.current!.currentTime)}
                >
                  End here
                </Button>
              </>
            )}
            {!isWhole && (
              <Button
                variant="quiet"
                className="px-2!"
                onClick={() => {
                  setStart(0);
                  setEnd(length);
                }}
              >
                Use the whole clip
              </Button>
            )}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">This clip is too short to cut.</p>
        )}
        <p className="mt-3 text-sm text-muted">
          Drag the two handles, or play the clip and press “Start here” and “End here”. Blurry
          moments inside this part are still cut out by themselves.
        </p>
      </fieldset>

      <label className="flex cursor-pointer gap-3 rounded-button border border-field bg-input p-4 transition-colors hover:border-ink">
        <input
          type="checkbox"
          name="sound"
          checked={hasSound}
          onChange={({ target }) => setHasSound(target.checked)}
          className="mt-0.5 size-5 shrink-0"
        />
        <span>
          <span className="block font-medium">Use the clip&apos;s own sound</span>
          <span className="mt-1 block text-sm text-muted">
            Turn it off if there is only noise. Then only the music is heard.
          </span>
        </span>
      </label>
    </>
  );
}

/** What the keys do on a handle, in seconds */
const STEPS: Record<string, number> = {
  ArrowLeft: -0.1,
  ArrowDown: -0.1,
  ArrowRight: 0.1,
  ArrowUp: 0.1,
  PageDown: -1,
  PageUp: 1,
};

/** 72.34 seconds: "1:12.3" */
function formatTime(seconds: number) {
  const tenths = Math.round(seconds * 10);
  const rest = (tenths % 600) / 10;
  return `${Math.floor(tenths / 600)}:${rest.toFixed(1).padStart(4, "0")}`;
}
