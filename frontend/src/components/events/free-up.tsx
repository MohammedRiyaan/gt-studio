"use client";

import { ChevronRight, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useMessage } from "@/components/ui/messages";
import { Notice } from "@/components/ui/notice";
import { FilePicture } from "@/components/videos/file-picture";
import { deleteUsedUploads } from "@/lib/event-actions";
import { VIDEO_TYPE_NAMES } from "@/lib/event-rules";
import { formatSize } from "@/lib/file-size";
import type { UsedVideo } from "@/lib/used-uploads";
import { countsText } from "./counts-text";

const FEW_FILES = 5; // Up to this many are shown right away.

/** The approved videos with their photos and clips. The admin chooses videos, and deletes the files of these. */
export function FreeUp({ videos }: { videos: UsedVideo[] }) {
  const router = useRouter();
  const showMessage = useMessage();
  const [selected, setSelected] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  const chosen = videos.filter(({ id }) => selected.includes(id));
  const isAll = chosen.length === videos.length;
  const size = addSizes(chosen);

  function close() {
    setIsOpen(false);
    setProblem(undefined);
  }

  // Next.js keeps a page in memory after leaving it. Nothing must be chosen or open on the next visit.
  useEffect(
    () => () => {
      close();
      setSelected([]);
    },
    [],
  );

  async function handleDelete() {
    setIsBusy(true);
    setProblem(undefined);
    try {
      const result = await deleteUsedUploads(chosen.map(({ id }) => id));
      if (result.problem) setProblem(result.problem);
      else {
        close();
        setSelected([]);
        showMessage(`${size} freed`);
        router.refresh();
      }
    } catch {
      setProblem("No connection. Check your internet, then try again.");
    }
    setIsBusy(false);
  }

  return (
    <>
      <p className="mt-2 text-muted">
        These videos are approved, so their photos and clips aren&apos;t needed any more. The
        finished videos stay.
      </p>
      {videos.length > 1 && (
        <Button
          variant="quiet"
          onClick={() => setSelected(isAll ? [] : videos.map(({ id }) => id))}
          className="-ml-4"
        >
          {isAll ? "Select none" : "Select all"}
        </Button>
      )}
      <ul
        className={`divide-y divide-line border-y border-line ${videos.length > 1 ? "" : "mt-4"}`}
      >
        {videos.map((video) => (
          <li key={video.id}>
            <VideoChoice
              video={video}
              isSelected={selected.includes(video.id)}
              onChange={(isSelected) =>
                setSelected((old) =>
                  isSelected ? [...old, video.id] : old.filter((id) => id !== video.id),
                )
              }
            />
          </li>
        ))}
      </ul>
      <Button
        variant="danger"
        icon={<Trash2 aria-hidden="true" />}
        disabled={chosen.length === 0}
        onClick={() => setIsOpen(true)}
        className="mt-5 w-full sm:w-auto"
      >
        {chosen.length === 0 ? "Select a video first" : `Free up ${size}`}
      </Button>
      <Dialog
        open={isOpen}
        onClose={close}
        title="Delete these photos and clips?"
        actions={
          <>
            <Button variant="secondary" data-autofocus onClick={close}>
              Keep files
            </Button>
            <Button
              variant="danger"
              busyLabel={isBusy ? "Deleting" : undefined}
              onClick={handleDelete}
            >
              Delete files
            </Button>
          </>
        }
      >
        <ul className="my-3 max-h-40 list-disc overflow-y-auto pl-5">
          {chosen.map(({ id, title, type, files, size }) => (
            <li key={id} className="wrap-anywhere">
              {title} ({VIDEO_TYPE_NAMES[type]}): {countFiles(files) || "previews"}, {size}
            </li>
          ))}
        </ul>
        <p>
          The finished videos stay. To change one of them later, you have to upload its files again.
          This can&apos;t be undone.
        </p>
        <div role="alert" className="mt-4 empty:hidden">
          {problem && <Notice tone="error">{problem}</Notice>}
        </div>
      </Dialog>
    </>
  );
}

function VideoChoice({
  video,
  isSelected,
  onChange,
}: {
  video: UsedVideo;
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
}) {
  const { type, title, eventName, size, files, otherSize } = video;
  return (
    <>
      <label className="-mx-2 flex cursor-pointer items-center gap-4 rounded-control px-2 py-3 transition-colors hover:bg-hover has-checked:bg-info-soft">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={({ target }) => onChange(target.checked)}
          className="size-6 shrink-0"
        />
        <span className="min-w-0 flex-1">
          <span className="block font-medium wrap-anywhere">{title}</span>
          <span className="block text-sm wrap-anywhere text-muted">
            {VIDEO_TYPE_NAMES[type]}, {eventName}
          </span>
        </span>
        <span className="text-sm font-medium whitespace-nowrap tabular-nums">{size}</span>
      </label>
      <details open={files.length <= FEW_FILES} className="group pl-8">
        <summary className="-mx-2 flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-control px-2 font-medium transition-colors hover:bg-hover active:bg-hover [&::-webkit-details-marker]:hidden">
          <ChevronRight
            aria-hidden="true"
            className="size-5 shrink-0 text-muted transition-transform group-open:rotate-90 motion-reduce:transition-none"
          />
          {countFiles(files) || "Previews"}
        </summary>
        <ul className="space-y-3 pt-1 pb-4">
          {files.map(({ id, kind, name, size, thumbnail }) => (
            <li key={id} className="flex items-center gap-3">
              <FilePicture src={thumbnail} kind={kind} />
              <p className="min-w-0 flex-1 truncate">{name}</p>
              <p className="text-sm whitespace-nowrap text-muted tabular-nums">{size}</p>
            </li>
          ))}
          {otherSize && (
            <li className="flex justify-between gap-3 text-sm text-muted">
              <span>Small pictures and previews</span>
              <span className="whitespace-nowrap tabular-nums">{otherSize}</span>
            </li>
          )}
        </ul>
      </details>
    </>
  );
}

const countFiles = (files: UsedVideo["files"]) =>
  countsText({
    photos: files.filter(({ kind }) => kind === "photo").length,
    clips: files.filter(({ kind }) => kind === "clip").length,
    videos: 0,
  });

const addSizes = (videos: UsedVideo[]) =>
  formatSize(videos.reduce((sum, { bytes }) => sum + bytes, 0));
