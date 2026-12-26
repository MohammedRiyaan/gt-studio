"use client";

import { type ReactNode, useEffect, useState } from "react";

let hasRisen = false;

/** The list of events. Its light comes up only once after opening the website, not on every way back to it. */
export function RisingList({ children }: { children: ReactNode }) {
  const [isRising, setIsRising] = useState(!hasRisen);
  useEffect(() => {
    const timer = setTimeout(() => {
      hasRisen = true;
      setIsRising(false);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);
  return <ul className={isRising ? "is-rising" : ""}>{children}</ul>;
}
