"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useMessage } from "@/components/ui/messages";
import { Notice } from "@/components/ui/notice";
import { deleteUsedUploads } from "@/lib/event-actions";

/** Makes room: deletes the photos and clips of approved videos. Asks first, because it can't be undone. */
export function DeleteUsed({
  videos,
  size,
}: {
  videos: { id: string; title: string }[];
  /** Ready to show, such as "2.1 GB" */
  size: string;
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

  async function handleDelete() {
    setIsBusy(true);
    setProblem(undefined);
    try {
      const result = await deleteUsedUploads(videos.map(({ id }) => id));
      if (result.problem) setProblem(result.problem);
      else {
        close();
        showMessage(`${size} freed`);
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
        variant="secondary"
        icon={<Trash2 aria-hidden="true" />}
        onClick={() => setIsOpen(true)}
        className="mt-3 w-full sm:w-auto"
      >
        Free up {size}
      </Button>
      <Dialog
        open={isOpen}
        onClose={close}
        title="Delete used photos and clips?"
        actions={
          <>
            <Button variant="secondary" data-autofocus onClick={close}>
              Keep files
            </Button>
            <Button
              variant="danger"
              busyLabel={isBusy ? "Deleting" : undefined}
              onClick={handleDelete}
            >
              Delete files
            </Button>
          </>
        }
      >
        <p>The uploaded photos and clips of these approved videos will be deleted ({size}):</p>
        <ul className="my-3 max-h-40 list-disc overflow-y-auto pl-5">
          {videos.map(({ id, title }) => (
            <li key={id} className="wrap-anywhere">
              {title}
            </li>
          ))}
        </ul>
        <p>
          The finished videos stay. To change one of them later, you have to upload its files again.
          This can&apos;t be undone.
        </p>
        <div role="alert" className="mt-4 empty:hidden">
          {problem && <Notice tone="error">{problem}</Notice>}
        </div>
      </Dialog>
    </>
  );
}
