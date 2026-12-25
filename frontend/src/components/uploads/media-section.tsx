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
import type { VideoType } from "@/lib/event-rules";
import { MAX_PHOTOS } from "@/lib/photo-rules";
import type { Media } from "@/lib/videos";
import { MediaGrid } from "./media-grid";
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

const count = (kinds: Media["kind"][]) => ({
  photos: kinds.filter((kind) => kind === "photo").length,
  clips: kinds.filter((kind) => kind === "clip").length,
  videos: 0,
});
const kindOf = ({ type }: Upload): Media["kind"] => (isClipType(type) ? "clip" : "photo");

/** The photos and clips of a YouTube video, or the one clip of a reel. The admin can also add new ones here. */
export function MediaSection({
  video,
  media,
  canAdd,
}: {
  video: { id: string; type: VideoType };
  media: Media[];
  canAdd: boolean;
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
      thumbnail: upload.preview,
      seconds: upload.seconds,
      link: upload.link,
    }))
    .reverse();
  const all = [...arrived, ...media];

  const isReel = video.type === "reel";
  const { photos, clips } = count(all.map(({ kind }) => kind));
  const reelIsFull =
    isReel &&
    (clips > 0 || uploads.some((upload) => isActive(upload) || upload.state === "failed"));

  return (
    <Card className="mt-6 px-4! sm:px-6!">
      <h2 className="mb-3 heading">{isReel ? "Clip" : "Photos and clips"}</h2>
      {!isReel && all.length > 0 && (
        <p className="text-muted tabular-nums">
          {photos} of at most {MAX_PHOTOS} photos, {clips} of at most {MAX_CLIPS.youtube} clips
        </p>
      )}
      {all.length === 0 && <p className="text-muted">{explainEmpty(isReel, canAdd)}</p>}
      {canAdd && (
        <>
          {isReel && clips > 0 && <p className="text-muted">{explainTooManyClips("reel")}</p>}
          {!reelIsFull && <ChooseFiles video={video} media={all} />}
          <Progress videoId={video.id} uploads={uploads} />
          <Problems videoId={video.id} uploads={uploads} />
        </>
      )}
      <MediaGrid media={all} isLarge={isReel} />
    </Card>
  );
}

function explainEmpty(isReel: boolean, canAdd: boolean) {
  const limits = "A clip can be 3 to 60 seconds long.";
  if (isReel) {
    return canAdd ? `No clip yet. A reel is made from exactly one clip. ${limits}` : "No clip yet.";
  }
  if (!canAdd) return "No photos or clips yet.";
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
          isOnline
            ? `Uploading ${countsText(count(current.map(kindOf)))}`
            : "Waiting for the internet"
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
  const arrived = countsText(count(done.map(kindOf)));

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
