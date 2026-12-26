"use client";

import { CircleCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ComponentProps, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useMessage } from "@/components/ui/messages";
import { Notice } from "@/components/ui/notice";
import { approveVideo } from "@/lib/event-actions";

/** Asks first, because the video shows students and can leave the app after this. "onDone" loads the new state. */
export function ApproveButton({
  videoId,
  renderId,
  hasOlder,
  variant,
  onDone,
}: {
  videoId: string;
  renderId: string;
  /** Approving deletes the older versions of the video */
  hasOlder: boolean;
  variant: ComponentProps<typeof Button>["variant"];
  onDone: () => Promise<unknown>;
}) {
  const router = useRouter();
  const showMessage = useMessage();
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  function close() {
    setIsOpen(false);
    setProblem(undefined);
  }

  // Next.js keeps a page in memory after leaving it. The question must not be open on the next visit.
  useEffect(() => close, []);

  async function handleApprove() {
    setIsBusy(true);
    setProblem(undefined);
    try {
      const result = await approveVideo(videoId, renderId);
      if (result.problem) setProblem(result.problem);
      else {
        await onDone();
        close();
        showMessage("Video approved");
        router.refresh(); // The frames in the event and in the list of events are lit now.
      }
    } catch {
      setProblem("No connection. Check your internet, then try again.");
    }
    setIsBusy(false);
  }

  return (
    <>
      <Button
        variant={variant}
        icon={<CircleCheck aria-hidden="true" />}
        onClick={() => setIsOpen(true)}
      >
        Approve video
      </Button>
      <Dialog
        open={isOpen}
        onClose={close}
        title="Approve this video?"
        actions={
          <>
            <Button variant="secondary" data-autofocus onClick={close}>
              Not yet
            </Button>
            <Button busyLabel={isBusy ? "Approving" : undefined} onClick={handleApprove}>
              Approve video
            </Button>
          </>
        }
      >
        <p>
          Have you watched it to the end? After you approve it, it can be downloaded and shared.
        </p>
        {hasOlder && (
          <p className="mt-3">
            The older final versions of this video are then deleted. This can&apos;t be undone.
          </p>
        )}
        <div role="alert" className="mt-4 empty:hidden">
          {problem && <Notice tone="error">{problem}</Notice>}
        </div>
      </Dialog>
    </>
  );
}
