import Image from "next/image";
import Link from "next/link";

/** The crest and the name at the top of a page. It leads to the events. */
export function HomeLink() {
  return (
    <Link
      href="/events"
      className="flex min-h-16 items-center gap-3 rounded-control pr-3 font-serif text-xl font-medium tracking-tight md:text-2xl"
    >
      <Image
        src="/logo/crest-132.webp"
        alt=""
        width={56}
        height={56}
        preload
        className="size-11 md:size-14"
      />
      GT Studio
    </Link>
  );
}
