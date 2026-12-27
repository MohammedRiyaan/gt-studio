"use client";

import { ImagePlus, RotateCw, X } from "lucide-react";
import {
  type ChangeEvent,
  type DragEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { countsText } from "@/components/events/counts-text";
import { UploadScene } from "@/components/scene/upload-scene";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useMessage } from "@/components/ui/messages";
import { Notice } from "@/components/ui/notice";
import { useSafeRefresh } from "@/components/use-safe-refresh";
import {
  comparePlayOrder,
  explainReelLength,
  formatLength,
  isClipType,
  LONGEST_REEL,
  MAX_CLIPS,
  usedSeconds,
} from "@/lib/clip-rules";
import { setRemoved } from "@/lib/event-actions";
import type { VideoType } from "@/lib/event-rules";
import type { Counts } from "@/lib/events";
import { MAX_PHOTOS } from "@/lib/photo-rules";
import type { Media } from "@/lib/videos";
import { type ChangeRemoved, countKinds, MediaGrid } from "./media-grid";
import {
  addFiles,
  cancelUploads,
  forgetProblems,
  isActive,
  tryAgain,
  type Upload,
  useUploads,
} from "./upload-queue";

// The endings are for Windows, which often doesn't know the types "image/heic" and "video/quicktime".
const CLIPS = "video/mp4,video/quicktime,.mov";
const PHOTOS = "image/jpeg,image/png,image/heic,image/heif,.heic,.heif";

const kindOf = ({ type }: Upload): Media["kind"] => (isClipType(type) ? "clip" : "photo");
const countUploads = (uploads: Upload[]) =>
  countKinds(uploads.map((upload) => ({ kind: kindOf(upload) })));

/**
 * The photos and clips of a YouTube video, or the clips of a reel. The admin can add new ones here, and remove what
 * shouldn't be used.
 */
export function MediaSection({
  video,
  media,
  gone,
  canEdit,
}: {
  /** "page" is the address of the video's own page. The pages for editing are below it. */
  video: { id: string; type: VideoType; page: string };
  media: Media[];
  /** How many files were deleted, after 30 days or to make room */
  gone: Counts;
  canEdit: boolean;
}) {
  const uploads = useUploads().filter((upload) => upload.videoId === video.id);
  useAfterUploading(uploads);

  // Files that have just arrived are shown right away, before the page has read the list again.
  const listed = new Set(media.map(({ id }) => id));
  const arrived = uploads
    .filter(({ state, mediaId }) => state === "done" && !listed.has(mediaId!))
    .map((upload): Media => ({
      id: upload.mediaId!,
      kind: kindOf(upload),
      name: upload.file.name,
      size: upload.file.size,
      type: upload.type!,
      thumbnail: upload.preview,
      seconds: upload.notes?.seconds,
      link: upload.link!,
      isRemoved: false,
    }))
    .reverse();
  const { all: newestFirst, changeRemoved } = useRemoving(video.id, [...arrived, ...media]);

  const hasGone = gone.photos + gone.clips > 0;
  const isReel = video.type === "reel";
  const all = isReel ? newestFirst.toSorted(comparePlayOrder) : newestFirst;
  const used = all.filter(({ isRemoved }) => !isRemoved);
  const isEmpty = all.length === 0;

  return (
    <DropArea isOn={canEdit} onDrop={(files) => addFiles(video, files, all)}>
      <h2 className="mb-3 heading">{isReel ? "Clips" : "Photos and clips"}</h2>
      {!isReel && !isEmpty && (
        <p className="mb-3 max-w-prose text-muted">
          Tap a picture to see it large. A YouTube video can have up to {MAX_PHOTOS}&nbsp;photos and{" "}
          {MAX_CLIPS.youtube}&nbsp;clips.
        </p>
      )}
      {isReel && used.length > 0 && <ReelLength clips={used} canEdit={canEdit} />}
      {hasGone && (
        <p className="mb-3 max-w-prose text-muted">
          {explainGone(gone)}
          {canEdit && " To use them again, upload them once more."}
        </p>
      )}
      {isEmpty && !hasGone && !canEdit && (
        <p className="text-muted">{isReel ? "No clips yet." : "No photos or clips yet."}</p>
      )}
      {canEdit && (
        <>
          <UploadArea
            video={video}
            uploads={uploads}
            isEmpty={isEmpty}
            hint={explainLimits(isReel)}
            chooseFiles={<ChooseFiles video={video} media={all} />}
          />
          <Problems videoId={video.id} uploads={uploads} />
        </>
      )}
      <MediaGrid
        media={all}
        isReel={isReel}
        videoPage={video.page}
        canEdit={canEdit}
        onChange={changeRemoved}
      />
    </DropArea>
  );
}

/** How long the clips of a reel are together, how long they may be, and in which order they play */
function ReelLength({ clips, canEdit }: { clips: Media[]; canEdit: boolean }) {
  const seconds = usedSeconds(clips);
  const problem = explainReelLength(seconds);
  return (
    <div className="mb-3 max-w-prose">
      <p className="text-muted tabular-nums">
        {countsText(countKinds(clips))}, {formatLength(seconds)} of up to{" "}
        {formatLength(LONGEST_REEL)}.
        {clips.length > 1 && " They play in this order, by the time in their names."}
        {clips.length > 1 && canEdit && " Tap a clip to watch, cut or remove it."}
      </p>
      {problem && canEdit && (
        <div className="mt-3">
          <Notice tone="warning">{problem}</Notice>
        </div>
      )}
    </div>
  );
}

/** On a computer, files can also be dropped anywhere on this part of the page. */
function DropArea({
  isOn,
  onDrop,
  children,
}: {
  isOn: boolean;
  onDrop: (files: File[]) => void;
  children: ReactNode;
}) {
  const [isOver, setIsOver] = useState(false);
  const hasFiles = (event: DragEvent) => isOn && event.dataTransfer.types.includes("Files");
  return (
    <section
      className={`mt-14 ${isOver ? "is-over" : ""}`}
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault(); // Otherwise the browser opens the file instead.
        setIsOver(true);
      }}
      onDragLeave={(event) => {
        // Also called when the mouse goes from one part of the section to another
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsOver(false);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setIsOver(false);
        onDrop([...event.dataTransfer.files]);
      }}
    >
      {children}
    </section>
  );
}

/**
 * Removes and restores. The screen shows it right away, and takes it back if it didn't work. It remembers the changes
 * itself instead of loading the whole list again: on a weak connection that is slow, and can break off halfway.
 */
function useRemoving(videoId: string, media: Media[]) {
  const [changes, setChanges] = useState<Record<string, boolean>>({});

  const changeRemoved: ChangeRemoved = async (ids, isRemoved) => {
    setChanges((old) => ({ ...old, ...Object.fromEntries(ids.map((id) => [id, isRemoved])) }));
    const { problem } = await setRemoved(videoId, ids, isRemoved).catch(() => ({
      problem: "No connection. Check your internet, then try again.",
    }));
    if (problem) {
      setChanges((old) => {
        // A file that was changed again in the meantime keeps its newer state.
        const failed = ids.filter((id) => old[id] === isRemoved);
        return { ...old, ...Object.fromEntries(failed.map((id) => [id, !isRemoved])) };
      });
    }
    return problem;
  };

  const all = media.map((one) => {
    const isRemoved = changes[one.id] ?? one.isRemoved;
    return isRemoved === one.isRemoved ? one : { ...one, isRemoved };
  });
  return { all, changeRemoved };
}

const explainGone = (gone: Counts) =>
  `${countsText(gone)} ${gone.photos + gone.clips === 1 ? "was" : "were"} deleted from the storage: after 30\u00a0days, or earlier to make room. Finished videos stay.`;

const explainLimits = (isReel: boolean) =>
  `${isReel ? `Choose 1 to ${MAX_CLIPS.reel}\u00a0clips, up to ${LONGEST_REEL}\u00a0seconds together.` : `Choose up to ${MAX_PHOTOS}\u00a0photos and ${MAX_CLIPS.youtube}\u00a0clips.`} A clip can be 3 to 60\u00a0seconds long.`;

function ChooseFiles({ video, media }: { video: { id: string; type: VideoType }; media: Media[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [isChecking, setIsChecking] = useState(false);
  const isReel = video.type === "reel";
  const label = isReel ? "Choose clips" : "Choose photos and clips";

  async function handleChange({ target }: ChangeEvent<HTMLInputElement>) {
    const files = [...(target.files ?? [])];
    target.value = ""; // So the same file can be chosen again
    setIsChecking(true);
    await addFiles(video, files, media);
    setIsChecking(false);
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        accept={isReel ? CLIPS : `${PHOTOS},${CLIPS}`}
        aria-label={label}
        onChange={handleChange}
        className="hidden"
      />
      <Button
        // Once something is there, "Start render" is the main button of the page.
        variant={media.length > 0 ? "secondary" : "primary"}
        icon={<ImagePlus aria-hidden="true" />}
        busyLabel={isChecking ? "Checking" : undefined}
        onClick={() => input.current?.click()}
        className="mt-3 w-full sm:w-auto"
      >
        {label}
      </Button>
      {/* The window for choosing files belongs to the phone or computer, and doesn't say this itself. */}
      <p className="mt-2 max-w-96 text-sm">
        <span className="pointer-coarse:hidden">
          To choose several at once, hold Ctrl and click them, or press Ctrl + A for all in a
          folder. You can also drag them here.
        </span>
        <span className="hidden pointer-coarse:inline">
          You can choose many at once: tap each one, or press and hold the first one if a tap opens
          it.
        </span>
      </p>
    </>
  );
}

const FOLD_AFTER = 3200; // Milliseconds to look at the finished upload, before its sky folds away

/**
 * Choosing files, and how far they are. Both happen under one sky (scene/upload-sky.ts): every file goes up as a kite,
 * and the light comes up with the whole upload. Without files to wait for, only the button is left.
 */
function UploadArea({
  video,
  uploads,
  isEmpty,
  hint,
  chooseFiles,
}: {
  video: { id: string; type: VideoType };
  uploads: Upload[];
  isEmpty: boolean;
  /** What can be uploaded */
  hint: string;
  chooseFiles: ReactNode;
}) {
  const isOnline = useIsOnline();
  const current = uploads.filter((upload) => upload.isCurrent);
  const isUploading = current.some(isActive);
  const done = current.filter(({ state }) => state === "done").length;
  // Only a complete upload is worth a celebration: nothing failed, and nothing was cancelled (then the list is shorter).
  const filesOnTheWay = isUploading ? current.length : 0;
  const [filesBefore, setFilesBefore] = useState(filesOnTheWay);
  const [isFinishing, setIsFinishing] = useState(false);
  if (filesOnTheWay !== filesBefore) {
    setFilesBefore(filesOnTheWay);
    const hasProblem = uploads.some(({ problem }) => problem);
    setIsFinishing(!isUploading && !hasProblem && done > 0 && done === filesBefore);
  }
  useEffect(() => {
    if (!isFinishing) return;
    const timer = setTimeout(() => setIsFinishing(false), FOLD_AFTER + 700);
    return () => clearTimeout(timer);
  }, [isFinishing]);

  if (!isEmpty && !isUploading && !isFinishing) return chooseFiles;

  // A clip is much larger than a photo, so this counts bytes and not files.
  const total = current.reduce((sum, { file }) => sum + file.size, 0);
  const sent = current.reduce((sum, upload) => sum + upload.sent * upload.file.size, 0);
  // Not 100% before every file has been checked in the storage
  const percent = isUploading ? Math.min(99, Math.round((sent / total) * 100)) : 100;
  const sky = {
    progress: isUploading ? percent / 100 : undefined,
    isHappy: isFinishing,
    flights: current
      .filter(({ state }) => state === "sending" || state === "done")
      .map((upload) => ({
        key: upload.key,
        isClip: kindOf(upload) === "clip",
        preview: upload.preview,
        sent: upload.sent,
        isDone: upload.state === "done",
      })),
  };

  return (
    <div className={`upload-fold ${isFinishing && !isEmpty ? "is-folding" : ""}`}>
      <UploadScene sky={sky}>
        {isUploading || isFinishing ? (
          <>
            <p
              aria-hidden="true"
              className="font-serif text-[5rem]/none tracking-tight tabular-nums"
            >
              {percent}
              <span className="text-[0.5em]">%</span>
            </p>
            <p className="mt-2 heading">
              {explainProgress(countUploads(current), isUploading, isOnline)}
            </p>
            {isUploading && (
              <>
                <p className="mt-1 max-w-72">
                  {done} of {current.length} done.{" "}
                  {isOnline
                    ? "Keep this website open."
                    : "It goes on by itself when the internet is back."}
                </p>
                <CancelUploads videoId={video.id} left={current.length - done} done={done} />
              </>
            )}
          </>
        ) : (
          <>
            <p className="font-serif text-[2rem]/[1.15] tracking-tight">
              {video.type === "reel" ? "No clips yet" : "Nothing here yet"}
            </p>
            <p className="mt-2 max-w-96">{hint}</p>
            {chooseFiles}
          </>
        )}
        {(isUploading || isFinishing) && (
          <progress aria-label="Upload" max={100} value={percent} className="progress" />
        )}
      </UploadScene>
    </div>
  );
}

function explainProgress(counts: Counts, isUploading: boolean, isOnline: boolean) {
  if (!isUploading) return "Everything is here";
  return isOnline ? `Uploading ${countsText(counts)}` : "Waiting for the internet";
}

function CancelUploads({ videoId, left, done }: { videoId: string; left: number; done: number }) {
  const showMessage = useMessage();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  function handleCancel() {
    close();
    cancelUploads(videoId);
    showMessage("Upload cancelled");
  }

  return (
    <>
      <Button
        variant="quiet"
        icon={<X aria-hidden="true" />}
        onClick={() => setIsOpen(true)}
        className="mt-1 -ml-4"
      >
        Cancel upload
      </Button>
      <Dialog
        open={isOpen}
        onClose={close}
        title="Cancel this upload?"
        actions={
          <>
            <Button variant="secondary" data-autofocus onClick={close}>
              Keep uploading
            </Button>
            <Button variant="danger" onClick={handleCancel}>
              Cancel upload
            </Button>
          </>
        }
      >
        <p>
          {left === 1 ? "1 file isn't" : `${left} files aren't`} finished yet and won&apos;t be
          added.{" "}
          {done > 0 && `The ${done} that ${done === 1 ? "has" : "have"} already arrived will stay.`}
        </p>
      </Dialog>
    </>
  );
}

/** Says which files didn't work. Files with the same reason are listed together. */
function Problems({ videoId, uploads }: { videoId: string; uploads: Upload[] }) {
  const files = uploads.filter(({ problem }) => problem);
  const problems = [...new Set(files.map(({ problem }) => problem))];
  const canTryAgain = uploads.some(({ state }) => state === "failed");

  return (
    <div role="alert" className="mt-6 empty:hidden">
      {problems.length > 0 && (
        <>
          <Notice tone="error">
            <ul className="space-y-3">
              {problems.map((problem) => (
                <li key={problem}>
                  {problem}
                  <span className="block text-sm font-normal">
                    {listNames(files.filter((file) => file.problem === problem))}
                  </span>
                </li>
              ))}
            </ul>
          </Notice>
          <div className="mt-3 flex flex-wrap gap-x-3">
            {canTryAgain && (
              <Button
                variant="secondary"
                icon={<RotateCw aria-hidden="true" />}
                onClick={() => tryAgain(videoId)}
              >
                Try again
              </Button>
            )}
            <Button
              variant="quiet"
              onClick={() => forgetProblems(videoId)}
              className={canTryAgain ? "" : "-ml-4"}
            >
              Hide this
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function listNames(files: Upload[]) {
  const names = files.slice(0, 5).map(({ file }) => {
    const megabytes = file.size / 1024 / 1024;
    return megabytes < 1 ? file.name : `${file.name} (${megabytes.toFixed(1)} MB)`;
  });
  if (files.length > 5) names.push(`${files.length - 5} more`);
  return new Intl.ListFormat("en-GB").format(names);
}

/** When nothing is on its way any more: says what arrived, and reads the list from the database again. */
function useAfterUploading(uploads: Upload[]) {
  const refresh = useSafeRefresh();
  const showMessage = useMessage();
  const wasUploading = useRef(false);
  const isUploading = uploads.some(isActive);
  const done = uploads.filter(({ state, isCurrent }) => state === "done" && isCurrent);
  const arrived = countsText(countUploads(done));

  useEffect(() => {
    if (wasUploading.current && !isUploading) {
      if (arrived) showMessage(`${arrived} uploaded`);
      // Also after a cancelled or failed upload: the last file may have arrived without us knowing.
      refresh();
    }
    wasUploading.current = isUploading;
  }, [isUploading, arrived, refresh, showMessage]);
}

function useIsOnline() {
  return useSyncExternalStore(
    (listener) => {
      addEventListener("online", listener);
      addEventListener("offline", listener);
      return () => {
        removeEventListener("online", listener);
        removeEventListener("offline", listener);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}
