"use client";

import { ChevronLeft, ChevronRight, CircleSlash, Scissors, Trash2, Undo2, X } from "lucide-react";
import Link from "next/link";
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { countPhoto, countVideo } from "@/components/count-downloads";
import { useLoadProblem } from "@/components/load-problem";
import { SmallPicture } from "@/components/small-picture";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { StatusLabel } from "@/components/ui/status-label";
import type { Media } from "@/lib/videos";
import type { ChangeRemoved } from "./media-grid";

const NEAR = 2; // How many neighbours on each side are ready, so swiping never shows an empty screen
const STAY = 300; // milliseconds. Full photos are large, so only those that somebody stops at are loaded.

/** Where a clip is cut */
export const editPage = (videoPage: string, clipId: string) => `${videoPage}/clips/${clipId}`;

/**
 * One photo or clip at a time on the whole screen. All of them lie side by side in a row that the browser scrolls:
 * that gives the swipe of the phone, and it stops at each one.
 */
export function MediaViewer({
  items,
  startId,
  videoPage,
  canEdit,
  onChange,
  onFail,
  onClose,
}: {
  items: Media[];
  startId: string;
  videoPage: string;
  canEdit: boolean;
  onChange: ChangeRemoved;
  /** A photo or clip can't be loaded */
  onFail: () => void;
  onClose: (lastId: string) => void;
}) {
  const start = Math.max(
    0,
    items.findIndex(({ id }) => id === startId),
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const row = useRef<HTMLDivElement>(null);
  /** Where a button or key is moving to, so quick presses add up */
  const target = useRef<number>(undefined);
  const [position, setPosition] = useState(start);
  const [hasMoved, setHasMoved] = useState(false);
  const [problem, setProblem] = useState<string>();
  const index = Math.min(position, items.length - 1);
  const current = items[index];

  // Opens at the chosen one. Turning the phone changes the width, and then the row has to be moved to the same one again.
  const latest = useRef(start);
  useEffect(() => {
    latest.current = index;
  }, [index]);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    const element = row.current!;
    let width = 0;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === width) return;
      width = element.clientWidth;
      element.scrollTo({ left: latest.current * width, behavior: "instant" });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function handleScroll() {
    const { scrollLeft, clientWidth } = row.current!;
    const next = Math.round(scrollLeft / clientWidth);
    if (next === target.current) target.current = undefined;
    if (next === index) return;
    setPosition(next);
    setHasMoved(true);
    setProblem(undefined);
  }

  function move(step: 1 | -1) {
    const next = (target.current ?? index) + step;
    if (next < 0 || next >= items.length) return;
    target.current = next;
    row.current!.scrollTo({ left: next * row.current!.clientWidth });
  }

  function handleKey(event: KeyboardEvent) {
    // In a clip that was tapped, the arrow keys go back and forth in the clip.
    if (event.target instanceof HTMLVideoElement) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    move(event.key === "ArrowRight" ? 1 : -1);
  }

  async function handleChange() {
    setProblem(undefined);
    setProblem(await onChange([current.id], !current.isRemoved));
  }

  if (!current) return null;
  return (
    <dialog
      ref={dialog}
      aria-label={current.kind === "clip" ? "Clip" : "Photo"}
      onClose={() => onClose(current.id)}
      onKeyDown={handleKey}
      className="dialog on-dark m-0 h-dvh max-h-none w-screen max-w-none flex-col overflow-hidden bg-navy pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-white open:flex"
    >
      <div className="flex items-center gap-3 py-1 pr-1 pl-4">
        <div role="status" className="min-w-0 flex-1">
          <p className="truncate font-medium">{current.name}</p>
          <p className="text-sm text-on-navy tabular-nums">
            {index + 1} of {items.length}
          </p>
        </div>
        {current.isRemoved && (
          <StatusLabel tone="neutral" icon={CircleSlash}>
            <span className="sr-only">This file is </span>Removed
          </StatusLabel>
        )}
        {canEdit && current.kind === "clip" && !current.isRemoved && (
          <Link
            href={editPage(videoPage, current.id)}
            className="flex min-h-12 shrink-0 items-center gap-2 rounded-button px-3 font-semibold underline decoration-on-navy underline-offset-4 transition-colors hover:bg-white/15 focus-visible:-outline-offset-4"
          >
            <Scissors aria-hidden="true" className="size-5" />
            Edit clip
          </Link>
        )}
        <button
          type="button"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
          className="flex size-12 shrink-0 items-center justify-center rounded-button transition-colors hover:bg-white/15 focus-visible:-outline-offset-4"
        >
          <X aria-hidden="true" className="size-6" />
        </button>
      </div>

      <div
        ref={row}
        role="group"
        tabIndex={0} // Safari doesn't let the keyboard reach a scrolling area by itself
        aria-label="Photos and clips, side by side"
        onScroll={handleScroll}
        onScrollEnd={() => (target.current = undefined)}
        onPointerDown={() => (target.current = undefined)}
        className="flex min-h-0 flex-1 snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overflow-y-hidden overscroll-x-contain focus-visible:-outline-offset-4 motion-safe:scroll-smooth"
      >
        {items.map((one, place) => (
          <div
            key={one.id}
            aria-hidden={place !== index}
            className={`relative w-full shrink-0 snap-center snap-always transition-opacity ${one.isRemoved ? "opacity-40" : ""}`}
          >
            {Math.abs(place - index) <= NEAR &&
              (one.kind === "photo" ? (
                <LargePhoto photo={one} isCurrent={place === index} onFail={onFail} />
              ) : place === index ? (
                <Player clip={one} autoPlay={!hasMoved} onFail={onFail} />
              ) : (
                <Picture src={one.thumbnail} />
              ))}
          </div>
        ))}
      </div>

      <div role="alert" className="px-4 pt-3 empty:hidden">
        {problem && <Notice tone="error">{problem}</Notice>}
      </div>
      <div className="flex min-h-18 items-center justify-center gap-4 px-4 py-3">
        {items.length > 1 && (
          <MoveButton label="Previous" isEnd={index === 0} onClick={() => move(-1)}>
            <ChevronLeft aria-hidden="true" className="size-7" />
          </MoveButton>
        )}
        {canEdit && (
          <Button
            variant="onNavy"
            icon={current.isRemoved ? <Undo2 aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
            onClick={handleChange}
            className="w-48"
          >
            {current.isRemoved ? "Restore" : "Remove"} {current.kind}
          </Button>
        )}
        {items.length > 1 && (
          <MoveButton label="Next" isEnd={index === items.length - 1} onClick={() => move(1)}>
            <ChevronRight aria-hidden="true" className="size-7" />
          </MoveButton>
        )}
      </div>
    </dialog>
  );
}

function MoveButton({
  label,
  isEnd,
  onClick,
  children,
}: {
  label: string;
  isEnd: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      // Not "disabled": the keyboard would lose its place at the first and last one.
      aria-disabled={isEnd}
      onClick={onClick}
      className="flex size-12 shrink-0 touch-manipulation items-center justify-center rounded-full border border-on-navy transition-colors hover:bg-white/15 aria-disabled:cursor-default aria-disabled:opacity-35 aria-disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

/** The small picture, until the photo or clip itself is there. It fills the space without cutting anything off. */
function Picture({ src }: { src?: string }) {
  return (
    <SmallPicture
      src={src}
      instead={null}
      loading="eager"
      className="absolute inset-0 size-full object-contain"
    />
  );
}

/** Shows the small picture right away, and the full photo on top of it as soon as it is there. */
function LargePhoto({
  photo,
  isCurrent,
  onFail,
}: {
  photo: Media;
  isCurrent: boolean;
  onFail: () => void;
}) {
  const { link, name, thumbnail, type } = photo;
  const [isWanted, setIsWanted] = useState(false);
  const [loadedLink, setLoadedLink] = useState<string>();
  const { message, explain } = useLoadProblem(
    link,
    "The full photo can't be shown here. It is safely stored.",
  );

  useEffect(() => {
    if (!isCurrent) return;
    const timer = setTimeout(() => setIsWanted(true), STAY);
    return () => clearTimeout(timer);
  }, [isCurrent]);

  // Only Safari shows HEIC. With <picture>, other browsers take the small picture and don't load the photo in vain.
  const isHeic = type === "image/heic" && thumbnail !== undefined;
  const isLoaded = loadedLink !== undefined;
  let note = message;
  if (!note && isHeic && loadedLink === thumbnail) {
    note = "This browser can't open HEIC photos, so this is the small picture.";
  } else if (!note && !isLoaded && isCurrent) note = "Loading the full photo";

  return (
    <>
      <Picture src={thumbnail} />
      {isWanted && !message && (
        <picture>
          {isHeic && <source type="image/heic" srcSet={link} />}
          <img
            src={isHeic ? thumbnail : link}
            alt={name}
            decoding="async"
            onLoad={({ currentTarget }) => {
              setLoadedLink(currentTarget.currentSrc);
              if (currentTarget.currentSrc !== thumbnail) countPhoto(photo.id);
            }}
            onError={() => {
              explain();
              onFail();
            }}
            className={`absolute inset-0 size-full object-contain transition-opacity ${isLoaded ? "" : "opacity-0"}`}
          />
        </picture>
      )}
      {note && <Note>{note}</Note>}
    </>
  );
}

function Player({
  clip,
  autoPlay,
  onFail,
}: {
  clip: Media;
  autoPlay: boolean;
  onFail: () => void;
}) {
  const { message, explain } = useLoadProblem(
    clip.link,
    "This browser can't play the clip. It is safely stored, and can still be used for the video.",
  );
  if (message) {
    return (
      <>
        <Picture src={clip.thumbnail} />
        <Note>{message}</Note>
      </>
    );
  }
  return (
    <video
      src={clip.link}
      poster={clip.thumbnail}
      aria-label={clip.name}
      controls
      autoPlay={autoPlay}
      preload="none" // Clips are large, so nothing is loaded before somebody plays it.
      playsInline
      onProgress={({ currentTarget }) => countVideo("media", clip.id, currentTarget)}
      onTimeUpdate={({ currentTarget }) => countVideo("media", clip.id, currentTarget)}
      onError={() => {
        explain();
        onFail();
      }}
      className="absolute inset-0 size-full object-contain"
    />
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="absolute inset-x-4 bottom-2 mx-auto w-fit max-w-prose rounded-control bg-navy/85 px-3 py-1.5 text-center text-sm">
      {children}
    </p>
  );
}
