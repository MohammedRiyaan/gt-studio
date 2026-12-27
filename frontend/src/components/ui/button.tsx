import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LinkIcon } from "./link-icon";

const styles = {
  // The one main action on a screen
  primary:
    "px-5 bg-main text-on-main hover:bg-main-hover hover:shadow-raised active:bg-main-hover active:shadow-none",
  // Other actions next to it
  secondary: "px-5 border border-field hover:border-ink hover:bg-hover active:bg-line",
  // Small actions inside cards and messages. With "-ml-4", their words begin where the text above begins.
  quiet: "px-4 underline decoration-field underline-offset-4 hover:bg-hover active:bg-line",
  // Deleting things
  danger:
    "px-5 bg-danger-fill text-white hover:bg-danger-strong hover:shadow-raised active:bg-danger-strong active:shadow-none",
  // On areas that are navy in both modes
  onNavy: "px-5 bg-white text-navy hover:bg-on-navy active:bg-on-navy",
};

const buttonClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-button py-2 font-semibold transition-[color,background-color,border-color,box-shadow,scale] active:duration-75 motion-safe:active:scale-95 disabled:cursor-not-allowed disabled:border-transparent disabled:bg-line disabled:text-muted disabled:no-underline aria-disabled:cursor-progress [&_svg]:size-5 [&_svg]:shrink-0";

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
      {icon && <LinkIcon>{icon}</LinkIcon>}
      {children}
    </Link>
  );
}
