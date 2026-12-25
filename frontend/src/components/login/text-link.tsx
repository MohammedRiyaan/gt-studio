import Link from "next/link";
import type { ReactNode } from "react";

/** A link on the white part of the login pages. It is at least 44 px high, so a thumb can hit it. */
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center px-2 font-medium text-navy underline decoration-field underline-offset-4 hover:decoration-navy focus-visible:outline-navy"
    >
      {children}
    </Link>
  );
}
