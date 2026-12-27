"use client";

import { Clapperboard, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useMessage } from "@/components/ui/messages";
import { useIsUploading } from "@/components/uploads/upload-queue";
import { repeatRender } from "@/lib/event-actions";
import { STILL_UPLOADING } from "@/lib/render-rules";

/**
 * Starts the newest render again with the same music: one that failed, or with "asFinal" a preview, now in full
 * quality. It asks first if today's free downloads are probably not enough. "onDone" loads the new state.
 */
export function RepeatButton({
  videoId,
  asFinal = false,
  onDone,
}: {
  videoId: string;
  asFinal?: boolean;
  onDone: () => Promise<unknown>;
}) {
  const showMessage = useMessage();
  const isUploading = useIsUploading(videoId);
  const [isBusy, setIsBusy] = useState(false);
  const [question, setQuestion] = useState<string>();
  const [isOpen, setIsOpen] = useState(false);
  const Icon = asFinal ? Clapperboard : RotateCcw;
  const close = () => setIsOpen(false);

  // Next.js keeps a page in memory after leaving it. The question must not be open on the next visit.
  useEffect(() => close, []);

  async function start(isSure: boolean) {
    if (isUploading) return showMessage(STILL_UPLOADING, "error");
    setIsBusy(true);
    try {
      const { problem, question } = await repeatRender(videoId, asFinal, isSure);
      if (question) setQuestion(question);
      setIsOpen(question !== undefined);
      if (!question) {
        showMessage(problem ?? "Sent to the render laptop", problem ? "error" : "success");
        await onDone();
      }
    } catch {
      close();
      showMessage("No connection. Check your internet, then try again.", "error");
    }
    setIsBusy(false);
  }

  return (
    <>
      <Button
        icon={<Icon aria-hidden="true" />}
        busyLabel={isBusy ? "Starting" : undefined}
        onClick={() => start(false)}
      >
        {asFinal ? "Make final video" : "Retry"}
      </Button>
      <Dialog
        open={isOpen}
        onClose={close}
        title="Start this render now?"
        actions={
          <>
            <Button variant="secondary" data-autofocus onClick={close}>
              Not now
            </Button>
            <Button busyLabel={isBusy ? "Starting" : undefined} onClick={() => start(true)}>
              Start anyway
            </Button>
          </>
        }
      >
        <p>{question}</p>
      </Dialog>
    </>
  );
}
