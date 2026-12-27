"use client";

import {
  Check,
  ImageOff,
  ListChecks,
  Play,
  Scissors,
  Trash2,
  Undo2,
  VideoOff,
  VolumeX,
  X,
} from "lucide-react";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { countsText } from "@/components/events/counts-text";
import { useNewLinks } from "@/components/load-problem";
import { SmallPicture } from "@/components/small-picture";
import { Button, ButtonLink } from "@/components/ui/button";
import { useMessage } from "@/components/ui/messages";
import { formatLength } from "@/lib/clip-rules";
import type { Media } from "@/lib/videos";
import { editPage, MediaViewer } from "./media-viewer";

/** Removes or restores files. Gives back what went wrong, or undefined when it worked. */
export type ChangeRemoved = (ids: string[], isRemoved: boolean) => Promise<string | undefined>;

type View = "all" | "photo" | "clip" | "removed";
const EMPTY_VIEWS: Record<View, string> = {
  all: "Everything is removed. Choose something else, or restore it under “Removed”.",
  photo: "There are no photos in this video.",
  clip: "There are no clips in this video.",
  removed: "Nothing is removed. What you remove is kept here, so you can restore it.",
};

export const countKinds = (media: Pick<Media, "kind">[]) => ({
  photos: media.filter(({ kind }) => kind === "photo").length,
  clips: media.filter(({ kind }) => kind === "clip").length,
  videos: 0,
});

/** The review screen: small pictures of everything in a video. Tapping one opens the large view. */
export function MediaGrid({
  media,
  isReel,
  videoPage,
  canEdit,
  onChange,
}: {
  media: Media[];
  isReel: boolean;
  videoPage: string;
  canEdit: boolean;
  onChange: ChangeRemoved;
}) {
  const showMessage = useMessage();
  const [view, setView] = useState<View>("all");
  /** The chosen files, or undefined while not choosing */
  const [selected, setSelected] = useState<Set<string>>();
  /** What the large view shows. The list stays the same while it is open, so a removed photo can be restored there. */
  const [opened, setOpened] = useState<{ ids: string[]; startId: string }>();
  const getNewLinks = useNewLinks();
  const selectButton = useRef<HTMLButtonElement>(null);
  const viewButton = useRef<HTMLButtonElement>(null); // of the view that is chosen

  const used = media.filter(({ isRemoved }) => !isRemoved);
  const views: Record<View, Media[]> = {
    all: used,
    photo: used.filter(({ kind }) => kind === "photo"),
    clip: used.filter(({ kind }) => kind === "clip"),
    removed: media.filter(({ isRemoved }) => isRemoved),
  };
  const shown = views[view];
  const isSelecting = selected !== undefined;
  const chosen = shown.filter(({ id }) => selected?.has(id));

  // Next.js keeps a page in memory after leaving it. A clip must not go on playing there.
  useEffect(
    () => () => {
      setOpened(undefined);
      setSelected(undefined);
    },
    [],
  );

  // Tiles are only drawn again when they change, so this function must stay the same one.
  const press = useRef<(id: string) => void>(undefined);
  useEffect(() => {
    press.current = (id) => {
      if (selected) setSelected(toggle(selected, id));
      else setOpened({ ids: shown.map((one) => one.id), startId: id });
    };
  });
  const handlePress = useCallback((id: string) => press.current?.(id), []);

  function handleView(next: View) {
    setView(next);
    if (isSelecting) setSelected(new Set()); // Nothing may be chosen that can't be seen.
  }

  function stopSelecting() {
    setSelected(undefined);
    selectButton.current?.focus({ preventScroll: true });
  }

  // When nothing is left in a view, the button that was pressed is gone. The keyboard then goes on at the chosen view.
  const isEmptied = useRef(false);
  useEffect(() => {
    if (shown.length > 0 || !isEmptied.current) return;
    isEmptied.current = false;
    viewButton.current?.focus({ preventScroll: true });
  }, [shown.length]);

  async function handleChange(files: Media[]) {
    const isRemoved = view !== "removed";
    isEmptied.current = files.length === shown.length;
    stopSelecting();
    const problem = await onChange(
      files.map(({ id }) => id),
      isRemoved,
    );
    if (problem) showMessage(problem, "error");
    else showMessage(`${countsText(countKinds(files))} ${isRemoved ? "removed" : "restored"}`);
  }

  function handleClose(lastId: string) {
    setOpened(undefined);
    // Goes on where the large view stopped, not where it began. A file that was removed there has no tile any more.
    (document.getElementById(tileId(lastId)) ?? viewButton.current)?.focus();
  }

  if (media.length === 0) return null;
  // One clip alone has its own two buttons. Several are chosen like in a YouTube video.
  const isOneClip = isReel && used.length === 1;
  const hasViews = !isReel || used.length > 1 || views.removed.length > 0 || view === "removed";
  return (
    <div className="mt-6">
      {hasViews && (
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Show" className="contents">
            {(isReel ? (["all", "removed"] as const) : (Object.keys(views) as View[])).map(
              (one) => (
                <button
                  key={one}
                  ref={view === one ? viewButton : undefined}
                  type="button"
                  aria-pressed={view === one}
                  onClick={() => handleView(one)}
                  className={`min-h-11 rounded-button border px-3 font-medium tabular-nums transition-[color,background-color,border-color,scale] motion-safe:active:scale-95 ${
                    view === one
                      ? "border-main bg-main text-on-main"
                      : "border-field hover:bg-hover active:bg-line"
                  }`}
                >
                  {viewName(one, isReel)} {views[one].length}
                </button>
              ),
            )}
          </div>
          {canEdit && shown.length > 0 && !(isOneClip && view === "all") && (
            <Button
              ref={selectButton}
              variant="quiet"
              icon={<ListChecks aria-hidden="true" />}
              onClick={() => (isSelecting ? stopSelecting() : setSelected(new Set()))}
              className="px-3! sm:ml-auto"
            >
              {isSelecting ? "Stop selecting" : "Select"}
            </Button>
          )}
        </div>
      )}

      {shown.length === 0 && <p className="mt-4 text-muted">{EMPTY_VIEWS[view]}</p>}
      <ul
        className={`empty:hidden ${hasViews ? "mt-4" : ""} ${
          isReel
            ? "grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2 *:only:col-span-2 sm:grid-cols-[repeat(auto-fill,10rem)] sm:gap-3 sm:*:only:col-span-1"
            : "grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] sm:gap-3"
        }`}
      >
        {shown.map((one) => (
          <Tile
            key={one.id}
            media={one}
            isTall={isReel}
            isSelected={selected?.has(one.id)}
            onPress={handlePress}
            onFail={getNewLinks}
          />
        ))}
      </ul>

      {isOneClip && canEdit && view === "all" && (
        <div className="mt-4 flex flex-wrap gap-3">
          <ButtonLink
            href={editPage(videoPage, shown[0].id)}
            variant="secondary"
            icon={<Scissors aria-hidden="true" />}
          >
            Edit clip
          </ButtonLink>
          <Button
            variant="secondary"
            icon={<Trash2 aria-hidden="true" />}
            onClick={() => handleChange(shown)}
          >
            Remove clip
          </Button>
        </div>
      )}
      {isSelecting && (
        <SelectionBar
          count={chosen.length}
          total={shown.length}
          isRestoring={view === "removed"}
          onSelectAll={() => setSelected(new Set(shown.map(({ id }) => id)))}
          onSelectNone={() => setSelected(new Set())}
          onStop={stopSelecting}
          onChange={() => handleChange(chosen)}
        />
      )}
      {opened && (
        <MediaViewer
          items={opened.ids.flatMap((id) => media.find((one) => one.id === id) ?? [])}
          startId={opened.startId}
          videoPage={videoPage}
          canEdit={canEdit}
          onChange={onChange}
          onFail={getNewLinks}
          onClose={handleClose}
        />
      )}
    </div>
  );
}

const tileId = (id: string) => `media-${id}`;

function viewName(view: View, isReel: boolean) {
  if (view === "all") return isReel ? "Clips" : "All";
  return { photo: "Photos", clip: "Clips", removed: "Removed" }[view];
}

function toggle(ids: Set<string>, id: string) {
  const changed = new Set(ids);
  if (!changed.delete(id)) changed.add(id);
  return changed;
}

/** Stays at the bottom of the screen while choosing, above the phone's menu and within reach of a thumb. */
function SelectionBar({
  count,
  total,
  isRestoring,
  onSelectAll,
  onSelectNone,
  onStop,
  onChange,
}: {
  count: number;
  total: number;
  isRestoring: boolean;
  onSelectAll: () => void;
  onSelectNone: () => void;
  onStop: () => void;
  onChange: () => void;
}) {
  const isAll = count > 0 && count === total;
  return (
    <div className="on-dark sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-5 mt-4 flex flex-wrap items-center gap-x-1 gap-y-2 rounded-2xl bg-navy p-2 text-white shadow-overlay md:bottom-6 dark:bg-navy-soft">
      <button
        type="button"
        aria-label="Stop selecting"
        onClick={onStop}
        className="flex size-11 items-center justify-center rounded-button transition-colors hover:bg-white/15"
      >
        <X aria-hidden="true" className="size-5" />
      </button>
      <p role="status" className="font-medium tabular-nums">
        {count} selected
      </p>
      <button
        type="button"
        onClick={isAll ? onSelectNone : onSelectAll}
        className="ml-auto min-h-11 rounded-button px-3 font-medium underline decoration-on-navy underline-offset-4 transition-colors hover:bg-white/15 sm:ml-2"
      >
        {isAll ? "Select none" : "Select all"}
      </button>
      <Button
        variant="onNavy"
        icon={isRestoring ? <Undo2 aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
        disabled={count === 0}
        onClick={onChange}
        className="w-full sm:ml-auto sm:w-auto"
      >
        {isRestoring ? "Restore" : "Remove"}
      </Button>
    </div>
  );
}

type TileProps = {
  media: Media;
  isTall: boolean;
  /** Undefined while not choosing */
  isSelected?: boolean;
  onPress: (id: string) => void;
  /** Its small picture can't be loaded */
  onFail: () => void;
};

const Tile = memo(function Tile({ media, isTall, isSelected, onPress, onFail }: TileProps) {
  const { id, kind, name, thumbnail, seconds = 0, trim, isMuted } = media;
  const Icon = kind === "clip" ? VideoOff : ImageOff;
  const length = formatLength(trim ? trim.end - trim.start : seconds);
  const edits = [trim && "cut", isMuted && "without its sound"].filter(Boolean).join(" and ");
  // It begins with the words on the picture, so that somebody who controls the phone by voice can say them.
  const label = kind === "clip" ? `${length} clip, ${edits && `${edits}, `}${name}` : name;
  return (
    <li
      className={`relative overflow-clip rounded-control bg-line ${isTall ? "aspect-[9/16]" : "aspect-square"}`}
    >
      <SmallPicture
        src={thumbnail}
        onFail={onFail}
        // A picture that has just arrived is still in this browser's memory. It comes out of the light.
        className={`size-full object-cover ${thumbnail?.startsWith("blob:") ? "is-developing" : ""}`}
        instead={
          <div className="flex size-full flex-col items-center justify-center gap-1 p-2 text-muted">
            <Icon aria-hidden="true" className="size-6 shrink-0" />
            <span className="max-w-full truncate text-sm">{name}</span>
          </div>
        }
      />
      <button
        id={tileId(id)}
        type="button"
        aria-label={isSelected === undefined ? `Open ${label}` : label}
        aria-pressed={isSelected}
        onClick={() => onPress(id)}
        // "scroll-mb": while choosing, the keyboard must not stop at a tile below the bar with "Remove".
        className={`absolute inset-0 rounded-control transition-colors hover:bg-navy/20 focus-visible:-outline-offset-4 active:bg-navy/30 ${
          isSelected ? "bg-navy/35 inset-ring-4 inset-ring-gold" : ""
        } ${isSelected === undefined ? "" : "scroll-mb-34 md:scroll-mb-24"}`}
      >
        {isSelected !== undefined && (
          <span
            className={`absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full border-2 ${
              isSelected ? "border-gold bg-gold text-navy" : "border-navy bg-white/85"
            }`}
          >
            {isSelected && <Check aria-hidden="true" className="size-4 stroke-3" />}
          </span>
        )}
        {kind === "clip" && (
          <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-control bg-navy px-2 py-0.5 text-sm font-medium text-white tabular-nums">
            {trim ? (
              <Scissors aria-hidden="true" className="size-3.5" />
            ) : (
              <Play aria-hidden="true" className="size-3.5 fill-current" />
            )}
            {length}
            {isMuted && <VolumeX aria-hidden="true" className="size-3.5" />}
          </span>
        )}
      </button>
    </li>
  );
});
