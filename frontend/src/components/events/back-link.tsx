import { ChevronLeft } from "lucide-react";
import Link from "next/link";

/** Sits above a page's title and leads one level up. At least 44 px high, so a thumb can hit it. */
export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="-mt-2 mb-1 -ml-1.5 inline-flex min-h-11 max-w-full items-center gap-1 rounded-control pr-2 font-medium text-muted transition-colors hover:text-navy active:text-navy"
    >
      <ChevronLeft aria-hidden="true" className="size-5 shrink-0" />
      <span className="truncate">{children}</span>
    </Link>
  );
}
