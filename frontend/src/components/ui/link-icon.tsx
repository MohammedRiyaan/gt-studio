"use client";

import { LoaderCircle } from "lucide-react";
import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";

/** The icon of a link that looks like a button. It turns into a spinner while a slow page is on its way. */
export function LinkIcon({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  if (!pending) return children;
  return <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />;
}
