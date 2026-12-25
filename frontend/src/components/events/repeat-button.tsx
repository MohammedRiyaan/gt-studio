"use client";

import { Clapperboard, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useMessage } from "@/components/ui/messages";
import { useIsUploading } from "@/components/uploads/upload-queue";
import { repeatRender } from "@/lib/event-actions";
import { STILL_UPLOADING } from "@/lib/render-rules";

/**
 * Starts the newest render again with the same music: one that failed, or with "asFinal" a preview, now in full
 * quality. "onDone" loads the new state.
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
  const Icon = asFinal ? Clapperboard : RotateCcw;

  async function handleClick() {
    if (isUploading) return showMessage(STILL_UPLOADING, "error");
    setIsBusy(true);
    try {
      const { problem } = await repeatRender(videoId, asFinal);
      showMessage(problem ?? "Sent to the render laptop", problem ? "error" : "success");
      await onDone();
    } catch {
      showMessage("No connection. Check your internet, then try again.", "error");
    }
    setIsBusy(false);
  }

  return (
    <Button
      icon={<Icon aria-hidden="true" />}
      busyLabel={isBusy ? "Starting" : undefined}
      onClick={handleClick}
    >
      {asFinal ? "Make final video" : "Retry"}
    </Button>
  );
}
