"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useMessage } from "@/components/ui/messages";
import { useIsUploading } from "@/components/uploads/upload-queue";
import { retryRender } from "@/lib/event-actions";
import { STILL_UPLOADING } from "@/lib/render-rules";

/** Starts a failed render again, with the same quality and music. "onDone" loads the new state. */
export function RetryButton({ videoId, onDone }: { videoId: string; onDone: () => Promise<void> }) {
  const showMessage = useMessage();
  const isUploading = useIsUploading(videoId);
  const [isBusy, setIsBusy] = useState(false);

  async function handleRetry() {
    if (isUploading) return showMessage(STILL_UPLOADING, "error");
    setIsBusy(true);
    try {
      const { problem } = await retryRender(videoId);
      showMessage(problem ?? "Sent to the render laptop", problem ? "error" : "success");
      await onDone();
    } catch {
      showMessage("No connection. Check your internet, then try again.", "error");
    }
    setIsBusy(false);
  }

  return (
    <Button
      icon={<RotateCcw aria-hidden="true" />}
      busyLabel={isBusy ? "Starting" : undefined}
      onClick={handleRetry}
    >
      Retry
    </Button>
  );
}
