import { useId } from "react";

/** Give a value from 0 to 100. Leave it out when the amount isn't known yet. */
export function ProgressBar({
  label,
  value,
  note,
}: {
  label: string;
  value?: number;
  /** Extra detail below the bar, for example "3 of 12 files" */
  note?: string;
}) {
  const id = useId();
  const percent = value === undefined ? undefined : Math.round(value);
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="min-w-0 font-medium wrap-anywhere">
          {label}
        </label>
        {percent !== undefined && <span className="tabular-nums">{percent}%</span>}
      </div>
      <progress id={id} max={100} value={percent} className="progress" />
      {note && <p className="mt-2 text-sm text-muted tabular-nums">{note}</p>}
    </div>
  );
}
