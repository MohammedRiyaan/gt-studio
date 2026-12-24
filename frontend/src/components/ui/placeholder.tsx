/** A grey shape that stands in for something still loading. Set its size with className. */
export function Placeholder({ className = "" }: { className?: string }) {
  return <div className={`animate-breathe rounded-control bg-line ${className}`} />;
}

/** Wrap a group of placeholders, so screen readers hear one short text instead of nothing. */
export function LoadingArea({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}
