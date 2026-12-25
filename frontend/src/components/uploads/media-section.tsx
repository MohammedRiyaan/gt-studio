"use client";

import { ImagePlus, RotateCw, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ChangeEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { countsText } from "@/components/events/counts-text";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useMessage } from "@/components/ui/messages";
import { Notice } from "@/components/ui/notice";
import { ProgressBar } from "@/components/ui/progress-bar";
import { explainTooManyClips, isClipType, MAX_CLIPS } from "@/lib/clip-rules";
import { setRemoved } from "@/lib/event-actions";
import type { VideoType } from "@/lib/event-rules";
import type { Counts } from "@/lib/events";
import { MAX_PHOTOS } from "@/lib/photo-rules";
import { KEPT_DAYS } from "@/lib/upload-age";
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
 * The photos and clips of a YouTube video, or the one clip of a reel. The admin can add new ones here, and remove what
 * shouldn't be used.
 */
export function MediaSection({
  video,
  media,
  gone,
  canEdit,
}: {
  video: { id: string; type: VideoType };
  media: Media[];
  /** How many files were deleted because they were too old */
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
      seconds: upload.seconds,
      link: upload.link!,
      isRemoved: false,
    }))
    .reverse();
  const { all, changeRemoved } = useRemoving(video.id, [...arrived, ...media]);

  const hasGone = gone.photos + gone.clips > 0;
  const isReel = video.type === "reel";
  const { clips } = countKinds(all.filter(({ isRemoved }) => !isRemoved));
  const reelIsFull =
    isReel &&
    (clips > 0 || uploads.some((upload) => isActive(upload) || upload.state === "failed"));

  return (
    <Card className="mt-6 px-4! sm:px-6!">
      <h2 className="mb-3 heading">{isReel ? "Clip" : "Photos and clips"}</h2>
      {!isReel && all.length > 0 && (
        <p className="text-muted">
          Tap a picture to see it large. A YouTube video can have up to {MAX_PHOTOS} photos and{" "}
          {MAX_CLIPS.youtube} clips.
        </p>
      )}
      {hasGone && (
        <p className="mb-3 text-muted">
          {explainGone(gone)}
          {canEdit && " To use them again, upload them once more."}
        </p>
      )}
      {all.length === 0 && !hasGone && (
        <p className="text-muted">{explainEmpty(isReel, canEdit)}</p>
      )}
      {canEdit && (
        <>
          {isReel && clips > 0 && <p className="text-muted">{explainTooManyClips("reel")}</p>}
          {!reelIsFull && <ChooseFiles video={video} media={all} />}
          <Progress videoId={video.id} uploads={uploads} />
          <Problems videoId={video.id} uploads={uploads} />
        </>
      )}
      <MediaGrid media={all} isReel={isReel} canEdit={canEdit} onChange={changeRemoved} />
    </Card>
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
  `${countsText(gone)} ${gone.photos + gone.clips === 1 ? "was" : "were"} deleted from the storage, as always after ${KEPT_DAYS} days. Finished videos stay.`;

function explainEmpty(isReel: boolean, canEdit: boolean) {
  const limits = "A clip can be 3 to 60 seconds long.";
  if (isReel) {
    return canEdit
      ? `No clip yet. A reel is made from exactly one clip. ${limits}`
      : "No clip yet.";
  }
  if (!canEdit) return "No photos or clips yet.";
  return `Nothing here yet. Choose up to ${MAX_PHOTOS} photos and ${MAX_CLIPS.youtube} clips. ${limits}`;
}

function ChooseFiles({ video, media }: { video: { id: string; type: VideoType }; media: Media[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [isChecking, setIsChecking] = useState(false);
  const isReel = video.type === "reel";
  const label = isReel ? "Choose clip" : "Choose photos and clips";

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
        multiple={!isReel}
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
    </>
  );
}

/** One bar for all files together, and a small one for each file that is being sent right now. */
function Progress({ videoId, uploads }: { videoId: string; uploads: Upload[] }) {
  const isOnline = useIsOnline();
  const current = uploads.filter((upload) => upload.isCurrent);
  if (!current.some(isActive)) return null;

  const done = current.filter(({ state }) => state === "done").length;
  // A clip is much larger than a photo, so the bar counts bytes and not files.
  const total = current.reduce((sum, { file }) => sum + file.size, 0);
  const sent = current.reduce((sum, upload) => sum + upload.sent * upload.file.size, 0);
  // Not 100% before every file has been checked in the storage
  const percent = Math.min(99, (sent / total) * 100);

  return (
    <div className="mt-6">
      <ProgressBar
        label={
          isOnline ? `Uploading ${countsText(countUploads(current))}` : "Waiting for the internet"
        }
        value={percent}
        note={
          isOnline
            ? `${done} of ${current.length} done. Keep this website open.`
            : `${done} of ${current.length} done. It goes on by itself when the internet is back.`
        }
      />
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {current
          .filter(({ state }) => state === "sending")
          .map(({ key, file, preview, sent }) => (
            <li key={key} className="flex items-center gap-3 py-2">
              <div className="size-12 shrink-0 overflow-clip rounded-lg bg-line">
                {preview && (
                  // eslint-disable-next-line @next/next/no-img-element -- it is only in this browser's memory
                  <img src={preview} alt="" className="size-full object-cover" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{file.name}</p>
                <progress
                  aria-label={`Uploading ${file.name}`}
                  max={100}
                  value={Math.round(sent * 100)}
                  className="progress mt-1.5"
                />
              </div>
              <span className="w-11 shrink-0 text-right text-sm tabular-nums">
                {Math.round(sent * 100)}%
              </span>
            </li>
          ))}
      </ul>
      <CancelUploads videoId={videoId} left={current.length - done} done={done} />
    </div>
  );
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
        className="mt-1 -ml-5"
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
              className={canTryAgain ? "" : "-ml-5"}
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
  const router = useRouter();
  const showMessage = useMessage();
  const wasUploading = useRef(false);
  const isUploading = uploads.some(isActive);
  const done = uploads.filter(({ state, isCurrent }) => state === "done" && isCurrent);
  const arrived = countsText(countUploads(done));

  useEffect(() => {
    if (wasUploading.current && !isUploading) {
      if (arrived) showMessage(`${arrived} uploaded`);
      // Also after a cancelled or failed upload: the last file may have arrived without us knowing.
      router.refresh();
    }
    wasUploading.current = isUploading;
  }, [isUploading, arrived, router, showMessage]);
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
