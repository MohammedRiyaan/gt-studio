"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLeave } from "@/components/forms/use-leave";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useMessage } from "@/components/ui/messages";
import { Notice } from "@/components/ui/notice";
import { deleteVideo } from "@/lib/event-actions";
import { VIDEO_TYPE_NAMES } from "@/lib/event-rules";
import type { Video } from "@/lib/events";

/**
 * Deletes a video, but asks first. In the list of an event it is only a bin, and "listId" is the heading above that list.
 * Without "listId" it is a button for the video's own page, and leads to the event afterwards.
 */
export function DeleteVideo({
  eventId,
  video: { id, type, title, stage },
  listId,
}: {
  eventId: string;
  video: Video;
  listId?: string;
}) {
  const router = useRouter();
  const leave = useLeave();
  const showMessage = useMessage();
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [isDeleted, setIsDeleted] = useState(false);
  const deleted = `${VIDEO_TYPE_NAMES[type]} deleted`;
  const what = type === "reel" ? "reel" : "YouTube video";

  function close() {
    setIsOpen(false);
    setProblem(undefined);
  }

  // Next.js keeps a page in memory after leaving it. The question must not be open on the next visit.
  useEffect(
    () => () => {
      close();
      setIsBusy(false);
    },
    [],
  );

  // The bin disappears together with its row, so the keyboard goes on from the heading of the list. This comes after the
  // question has closed, because that gives the keyboard back to the bin.
  useEffect(() => {
    if (isDeleted && listId) document.getElementById(listId)?.focus();
  }, [isDeleted, listId]);

  async function handleDelete() {
    setIsBusy(true);
    setProblem(undefined);
    try {
      // Files can still be on their way to this video. The code for uploads is large, so it is only loaded now.
      const { cancelUploads } = await import("@/components/uploads/upload-queue");
      cancelUploads(id);
      const result = await deleteVideo(eventId, id);
      if (result.problem) setProblem(result.problem);
      else if (!listId) return leave(`/events/${eventId}`, deleted);
      else {
        close();
        setIsDeleted(true);
        showMessage(deleted);
        router.refresh();
      }
    } catch {
      setProblem("No connection. Check your internet, then try again.");
    }
    setIsBusy(false);
  }

  return (
    <>
      {isDeleted && <span data-deleted hidden />}
      <Button
        variant="quiet"
        aria-label={listId && `Delete ${what} ${title}`}
        icon={<Trash2 aria-hidden="true" />}
        onClick={() => setIsOpen(true)}
        // "relative" puts it above the link that covers the whole row.
        className={
          listId ? "relative size-12 shrink-0 px-0! text-muted hover:text-danger" : undefined
        }
      >
        {!listId && "Delete video"}
      </Button>
      <Dialog
        open={isOpen}
        onClose={close}
        title={`Delete ${title}?`}
        actions={
          <>
            <Button variant="secondary" data-autofocus onClick={close}>
              Keep video
            </Button>
            <Button
              variant="danger"
              busyLabel={isBusy ? "Deleting" : undefined}
              onClick={handleDelete}
            >
              Delete video
            </Button>
          </>
        }
      >
        <p>
          This {what} will be deleted with{" "}
          {type === "reel" ? "its uploaded clips" : "all its uploaded photos and clips"}, also from
          the storage. The event stays.{" "}
          {stage === "approved" && "First download the finished video if you want to keep it. "}
          {stage === "ready" && "Its finished video will be lost too. "}
          This can&apos;t be undone.
        </p>
        <div role="alert" className="mt-4 empty:hidden">
          {problem && <Notice tone="error">{problem}</Notice>}
        </div>
      </Dialog>
    </>
  );
}
