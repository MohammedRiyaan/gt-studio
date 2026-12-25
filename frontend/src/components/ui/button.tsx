import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const styles = {
  // The one main action on a screen
  primary: "bg-navy text-white hover:bg-navy-soft active:bg-navy-soft",
  // Other actions next to it
  secondary: "border border-field bg-white text-navy hover:bg-canvas active:bg-line",
  // Small actions inside cards and messages
  quiet:
    "text-navy underline decoration-field underline-offset-4 hover:bg-navy/6 active:bg-navy/12",
  // Deleting things
  danger: "bg-danger text-white hover:bg-danger-strong active:bg-danger-strong",
};

const buttonClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-control px-5 py-2 font-semibold transition-colors disabled:cursor-not-allowed disabled:border-transparent disabled:bg-line disabled:text-muted disabled:no-underline aria-disabled:cursor-progress [&_svg]:size-5 [&_svg]:shrink-0";

type ButtonProps = ComponentProps<"button"> & {
  variant?: keyof typeof styles;
  icon?: ReactNode;
  /** Text to show while working, for example "Saving". The button ignores clicks meanwhile. */
  busyLabel?: string;
};

export function Button({
  variant = "primary",
  icon,
  busyLabel,
  className = "",
  type = "button",
  onClick,
  children,
  ...props
}: ButtonProps) {
  const isBusy = busyLabel !== undefined;

  return (
    <button
      {...props}
      type={type}
      // aria-disabled (not disabled) keeps the keyboard's place on the button while it works.
      aria-disabled={isBusy || undefined}
      onClick={(event) => (isBusy ? event.preventDefault() : onClick?.(event))}
      className={`${buttonClass} ${styles[variant]} ${className}`}
    >
      {isBusy ? (
        <LoaderCircle
          aria-hidden="true"
          className="motion-safe:animate-spin motion-reduce:hidden"
        />
      ) : (
        icon
      )}
      {busyLabel ?? children}
    </button>
  );
}

/** Looks like a button, but opens another page. */
export function ButtonLink({
  variant = "primary",
  icon,
  className = "",
  children,
  ...props
}: ComponentProps<typeof Link> & Pick<ButtonProps, "variant" | "icon">) {
  return (
    <Link {...props} className={`${buttonClass} ${styles[variant]} ${className}`}>
      {icon}
      {children}
    </Link>
  );
}
