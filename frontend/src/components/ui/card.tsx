import type { ReactNode } from "react";

/** Groups one thing. Don't put a card inside a card. */
export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`rounded-card border border-line bg-surface p-6 ${className}`}>{children}</div>
  );
}
