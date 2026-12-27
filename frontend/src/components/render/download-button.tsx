"use client";

import { Download } from "lucide-react";
import { type ComponentProps, type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { useMessage } from "@/components/ui/messages";

/** Saves an approved video on this phone or laptop. Each press asks the server for a new link, which soon stops working. */
export function DownloadButton({
  videoId,
  renderId,
  variant,
  className,
  children,
}: {
  videoId: string;
  renderId: string;
  variant?: ComponentProps<typeof Button>["variant"];
  className?: string;
  children: ReactNode;
}) {
  const showMessage = useMessage();
  const [isBusy, setIsBusy] = useState(false);

  async function handleDownload() {
    setIsBusy(true);
    try {
      const answer = await fetch(`/api/videos/${videoId}/renders/${renderId}/download`, {
        cache: "no-store",
      });
      const { link, problem }: { link?: string; problem?: string } = await answer.json();
      // The storage tells the browser to save the file, so the page stays open.
      if (link) location.assign(link);
      else showMessage(problem ?? "The download didn't start. Try again in a moment.", "error");
    } catch {
      showMessage("No connection. Check your internet, then try again.", "error");
    }
    setIsBusy(false);
  }

  return (
    <Button
      variant={variant}
      icon={<Download aria-hidden="true" />}
      busyLabel={isBusy ? "Preparing" : undefined}
      onClick={handleDownload}
      className={className}
    >
      {children}
    </Button>
  );
}
