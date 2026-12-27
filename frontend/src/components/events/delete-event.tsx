"use client";

import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useLeave } from "@/components/forms/use-leave";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { deleteEvent } from "@/lib/event-actions";
import type { Counts, SchoolEvent } from "@/lib/events";
import { countsText } from "./counts-text";

export function DeleteEvent({ event, counts }: { event: SchoolEvent; counts: Counts }) {
  const leave = useLeave();
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const contents = countsText(counts);

  function close() {
    setIsOpen(false);
    setProblem(undefined);
  }

  // Next.js keeps a page in memory after leaving it. The question must not be open on the next visit.
  useEffect(
    () => () => {
      setIsOpen(false);
      setIsBusy(false);
      setProblem(undefined);
    },
    [],
  );

  async function handleDelete() {
    setIsBusy(true);
    setProblem(undefined);
    try {
      const result = await deleteEvent(event.id);
      if (!result.problem) return leave("/events", "Event deleted");
      setProblem(result.problem);
    } catch {
      setProblem("No connection. Check your internet, then try again.");
    }
    setIsBusy(false);
  }

  return (
    <>
      <Button variant="quiet" icon={<Trash2 aria-hidden="true" />} onClick={() => setIsOpen(true)}>
        Delete event
      </Button>
      <Dialog
        open={isOpen}
        onClose={close}
        title={`Delete ${event.name}?`}
        actions={
          <>
            <Button variant="secondary" data-autofocus onClick={close}>
              Keep event
            </Button>
            <Button
              variant="danger"
              busyLabel={isBusy ? "Deleting" : undefined}
              onClick={handleDelete}
            >
              Delete event
            </Button>
          </>
        }
      >
        <p>
          {contents
            ? `The event and its ${contents} will be deleted, also from the storage.`
            : "The event is still empty."}{" "}
          {counts.videos > 0 && "First download the finished videos you want to keep. "}
          This can&apos;t be undone.
        </p>
        <div role="alert" className="mt-4 empty:hidden">
          {problem && <Notice tone="error">{problem}</Notice>}
        </div>
      </Dialog>
    </>
  );
}
