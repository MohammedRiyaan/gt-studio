"use client";

import { ImagePlus, RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ChangeEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useMessage } from "@/components/ui/messages";
import { Notice } from "@/components/ui/notice";
import { ProgressBar } from "@/components/ui/progress-bar";
import { MAX_PHOTOS } from "@/lib/photo-rules";
import type { Photo } from "@/lib/videos";
import { PhotoGrid } from "./photo-grid";
import {
  addPhotos,
  forgetProblems,
  isActive,
  tryAgain,
  type Upload,
  useUploads,
} from "./upload-queue";

// The endings are for Windows, which often doesn't know the type "image/heic".
const ACCEPT = "image/jpeg,image/png,image/heic,image/heif,.heic,.heif";

/** The photos of a YouTube video. The admin can also add new ones here. */
export function PhotoSection({
  videoId,
  photos,
  canAdd,
}: {
  videoId: string;
  photos: Photo[];
  canAdd: boolean;
}) {
  const uploads = useUploads().filter((upload) => upload.videoId === videoId);
  useAfterUploading(uploads);

  // Photos that have just arrived are shown right away, before the page has read the list again.
  const listed = new Set(photos.map(({ id }) => id));
  const arrived = uploads
    .filter(({ state, photoId }) => state === "done" && !listed.has(photoId!))
    .map(({ photoId, file, preview }) => ({
      id: photoId!,
      name: file.name,
      size: file.size,
      thumbnail: preview,
    }))
    .reverse();
  const all = [...arrived, ...photos];

  return (
    <Card className="mt-6 px-4! sm:px-6!">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="heading">Photos</h2>
        {all.length > 0 && (
          <p className="text-muted tabular-nums">
            {all.length} of at most {MAX_PHOTOS}
          </p>
        )}
      </div>
      {all.length === 0 && (
        <p className="text-muted">
          {canAdd
            ? `No photos yet. Choose up to ${MAX_PHOTOS} from this phone or computer.`
            : "No photos yet."}
        </p>
      )}
      {canAdd && (
        <>
          <ChoosePhotos videoId={videoId} photos={all} />
          <Progress uploads={uploads} />
          <Problems videoId={videoId} uploads={uploads} />
        </>
      )}
      <PhotoGrid photos={all} />
    </Card>
  );
}

function ChoosePhotos({ videoId, photos }: { videoId: string; photos: Photo[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [isChecking, setIsChecking] = useState(false);

  async function handleChange({ target }: ChangeEvent<HTMLInputElement>) {
    const files = [...(target.files ?? [])];
    target.value = ""; // So the same photo can be chosen again
    setIsChecking(true);
    await addPhotos(videoId, files, photos);
    setIsChecking(false);
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        aria-label="Photos"
        onChange={handleChange}
        className="hidden"
      />
      <Button
        icon={<ImagePlus aria-hidden="true" />}
        busyLabel={isChecking ? "Checking" : undefined}
        onClick={() => input.current?.click()}
        className="mt-3 w-full sm:w-auto"
      >
        Choose photos
      </Button>
    </>
  );
}

/** One bar for all photos together, and a small one for each photo that is being sent right now. */
function Progress({ uploads }: { uploads: Upload[] }) {
  const isOnline = useIsOnline();
  const current = uploads.filter((upload) => upload.isCurrent);
  if (!current.some(isActive)) return null;

  const done = current.filter(({ state }) => state === "done").length;
  const sent = current.reduce((sum, upload) => sum + upload.sent, 0);
  // Not 100% before every photo has been checked in the storage
  const percent = Math.min(99, (sent / current.length) * 100);

  return (
    <div className="mt-6">
      <ProgressBar
        label={isOnline ? "Uploading photos" : "Waiting for the internet"}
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
    </div>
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

/** When the last photo is through: says so, and reads the list of photos from the database again. */
function useAfterUploading(uploads: Upload[]) {
  const router = useRouter();
  const showMessage = useMessage();
  const wasUploading = useRef(false);
  const isUploading = uploads.some(isActive);
  const done = uploads.filter(({ state, isCurrent }) => state === "done" && isCurrent).length;

  useEffect(() => {
    if (wasUploading.current && !isUploading && done > 0) {
      showMessage(done === 1 ? "1 photo uploaded" : `${done} photos uploaded`);
      router.refresh();
    }
    wasUploading.current = isUploading;
  }, [isUploading, done, router, showMessage]);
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
