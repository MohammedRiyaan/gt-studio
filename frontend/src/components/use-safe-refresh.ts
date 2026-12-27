"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { keepTrying } from "@/components/uploads/keep-trying";

/**
 * Loads the data of the page again, for moments when the connection may be gone. Without internet, Next.js would
 * replace the whole website with the browser's error page, and the list of uploads would be lost. So this waits until
 * the website answers.
 */
export function useSafeRefresh() {
  const router = useRouter();
  return useCallback(async () => {
    try {
      await keepTrying(askWebsite);
      router.refresh();
    } catch {
      // Still no connection after a minute. The page stays as it is.
    }
  }, [router]);
}

/** Any small file will do. Only the answer matters, so the file itself isn't sent. */
const askWebsite = () =>
  fetch("/favicon.ico", { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(10_000) });
