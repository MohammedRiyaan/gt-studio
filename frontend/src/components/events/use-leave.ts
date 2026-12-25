"use client";

import { useRouter } from "next/navigation";
import { useMessage } from "@/components/ui/messages";

/** After something was saved or deleted: leaves the form for another page, and says there what happened. */
export function useLeave() {
  const router = useRouter();
  const showMessage = useMessage();
  return (path: string, message: string) => {
    // "replace" instead of "push": the back button must not lead to a form that was already sent.
    router.replace(path);
    // Next.js keeps earlier pages in memory for the back button. They are out of date now.
    router.refresh();
    showMessage(message);
  };
}
