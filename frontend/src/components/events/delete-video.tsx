"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useMessage } from "@/components/ui/messages";
import { Notice } from "@/components/ui/notice";
import { deleteVideo } from "@/lib/event-actions";
import { VIDEO_TYPE_NAMES } from "@/lib/event-rules";
import type { Video } from "@/lib/events";

/** The bin next to a video in the list of an event. It asks first. "listId" is the heading above that list. */
export function DeleteVideo({
  eventId,
  video: { id, type, title, stage },
  listId,
}: {
  eventId: string;
  video: Video;
  listId: string;
}) {
  const router = useRouter();
  const showMessage = useMessage();
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const what = type === "reel" ? "reel" : "YouTube video";

  function close() {
    setIsOpen(false);
    setProblem(undefined);
  }

  // Next.js keeps a page in memory after leaving it. The question must not be open on the next visit.
  useEffect(() => close, []);

  async function handleDelete() {
    setIsBusy(true);
    setProblem(undefined);
    try {
      const result = await deleteVideo(eventId, id);
      if (result.problem) setProblem(result.problem);
      else {
        close();
        // This button is about to disappear, so the keyboard goes on from the heading of the list.
        document.getElementById(listId)?.focus();
        showMessage(`${VIDEO_TYPE_NAMES[type]} deleted`);
        router.refresh();
      }
    } catch {
      setProblem("No connection. Check your internet, then try again.");
    }
    setIsBusy(false);
  }

  return (
    <>
      <Button
        variant="quiet"
        aria-label={`Delete ${what} ${title}`}
        icon={<Trash2 aria-hidden="true" />}
        onClick={() => setIsOpen(true)}
        // "relative" puts it above the link that covers the whole row.
        className="relative size-12 shrink-0 px-0! text-muted hover:text-danger"
      />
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
          {type === "reel" ? "its uploaded clip" : "all its uploaded photos and clips"}, also from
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
