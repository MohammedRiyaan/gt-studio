import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

/** For a page or list with nothing in it yet: two empty frames on the horizon, what will be here, and how to begin. */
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
    <div className="max-w-xl">
      <div aria-hidden="true" className="relative mb-6 flex items-end gap-3 px-2 pb-0.5">
        <span className="frame h-20! w-11.5!" />
        <span className="is-wide frame h-16! w-28!" />
        <span className="horizon" />
      </div>
      <h2 className="heading">{title}</h2>
      <p className="mt-2 text-muted">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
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
      className="max-w-2xl rounded-card border border-danger/35 bg-surface p-6 sm:p-8"
    >
      {/* It stands in for the whole page, so this is the page's main heading */}
      <h1 className="flex gap-3 heading">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-danger" />
        {title}
      </h1>
      <p className="mt-2 text-muted">{children}</p>
      <div className="mt-5">{action}</div>
    </div>
  );
}
