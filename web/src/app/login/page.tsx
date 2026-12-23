import type { Metadata } from "next";
import Image from "next/image";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <main className="on-dark flex min-h-dvh flex-col items-center bg-navy pt-[max(2rem,env(safe-area-inset-top))] lg:flex-row lg:justify-center lg:gap-24 lg:px-16 lg:pt-0">
      <Image
        src="/logo/crest-640.webp"
        alt="Golden Threshold High School, Warangal"
        width={640}
        height={640}
        preload
        className="h-auto w-40 shrink-0 md:w-56 lg:w-88"
      />

      {/* The white "doorway". Its top edge is the shield curve from the school crest. */}
      <div className="mt-6 flex w-full max-w-lg flex-1 flex-col lg:mt-0 lg:h-dvh lg:max-w-md lg:flex-none lg:justify-end">
        <svg
          viewBox="0 0 400 48"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="-mb-px block h-12 w-full shrink-0"
        >
          <path d="M0 48V34C80 40 158 30 200 3C242 30 320 40 400 34V48Z" className="fill-white" />
          {/* The gold line draws itself once when the page opens (not with "reduce motion"). */}
          <path
            d="M0 34C80 40 158 30 200 3C242 30 320 40 400 34"
            className="animate-draw fill-none stroke-gold stroke-3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div className="flex-1 bg-white px-6 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-12 lg:min-h-[68dvh] lg:flex-none">
          <h1 className="title">School Video Maker</h1>
          <p className="mt-2 text-muted">Log in to make videos from school events.</p>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
