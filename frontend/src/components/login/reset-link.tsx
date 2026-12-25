"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { openResetLink } from "@/lib/login-actions";
import { TextLink } from "./text-link";

/**
 * Supabase puts the login behind a "#" in the address (/auth/confirm#access_token=...). Browsers never send
 * that part to a server, so it can't end up in a log. It has to be read here, in the browser.
 */
export function ResetLink() {
  const link = useRef<URLSearchParams>(null);
  const [problem, setProblem] = useState<string>();

  async function open() {
    setProblem(undefined);
    const accessToken = link.current?.get("access_token");
    const refreshToken = link.current?.get("refresh_token");
    // Without them, Supabase refused the link: it was used before, or is too old.
    if (!accessToken || !refreshToken) {
      return window.location.replace("/forgot-password?message=link-expired");
    }
    try {
      const result = await openResetLink(accessToken, refreshToken);
      if (!result.problem) return window.location.replace("/new-password");
      setProblem(result.problem);
    } catch {
      setProblem("No connection. Check your internet, then try again.");
    }
  }

  useEffect(() => {
    if (link.current) return; // Only once
    link.current = new URLSearchParams(window.location.hash.slice(1));
    // Take the login out of the address bar and the browser's history.
    window.history.replaceState(null, "", window.location.pathname);
    void open();
  }, []);

  if (!problem) {
    return (
      <p role="status" className="mt-6 flex items-center gap-3 text-muted">
        <LoaderCircle
          aria-hidden="true"
          className="size-5 shrink-0 motion-safe:animate-spin motion-reduce:hidden"
        />
        One moment
      </p>
    );
  }
  return (
    <>
      <div role="alert" className="mt-6">
        <Notice tone="error">{problem}</Notice>
      </div>
      <Button className="mt-8 w-full focus-visible:outline-navy" onClick={open}>
        Try again
      </Button>
      <p className="mt-3 text-center">
        <TextLink href="/forgot-password">Ask for a new link</TextLink>
      </p>
    </>
  );
}
