import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "./card";

/** The two kinds of video (wide and tall) as frames, each holding the crest's doorway curve. */
function VideoFrames() {
  return (
    <svg viewBox="0 0 176 112" aria-hidden="true" className="h-auto w-44 max-w-full shrink-0">
      <rect x="2" y="8" width="138" height="78" rx="8" className="fill-navy" />
      <path d="M10 78V61C36 64 58 59 71 44C84 59 106 64 132 61V78Z" className="fill-canvas" />
      <path
        d="M10 61C36 64 58 59 71 44C84 59 106 64 132 61"
        className="fill-none stroke-gold stroke-2"
      />
      <rect
        x="110"
        y="22"
        width="52"
        height="88"
        rx="8"
        className="fill-navy stroke-white stroke-4"
      />
      <path
        d="M118 102V77C125 78 132 75 136 66C140 75 147 78 154 77V102Z"
        className="fill-canvas"
      />
      <path
        d="M118 77C125 78 132 75 136 66C140 75 147 78 154 77"
        className="fill-none stroke-gold stroke-2"
      />
    </svg>
  );
}

/** For a page or list with nothing in it yet: says what will be here and how to begin. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card className="flex max-w-2xl flex-col gap-6 sm:p-8 lg:flex-row lg:items-center lg:gap-8">
      <VideoFrames />
      <div>
        <h2 className="heading">{title}</h2>
        <p className="mt-2 text-muted">{children}</p>
        {action && <div className="mt-5">{action}</div>}
      </div>
    </Card>
  );
}

/** For something that couldn't load: says what happened, then offers the way forward. */
export function ErrorState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="max-w-2xl rounded-card border border-danger/35 bg-white p-6 sm:p-8"
    >
      <h2 className="flex gap-3 heading">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-danger" />
        {title}
      </h2>
      <p className="mt-2 text-muted">{children}</p>
      <div className="mt-5">{action}</div>
    </div>
  );
}
