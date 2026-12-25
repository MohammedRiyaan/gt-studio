"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import type { useForm } from "@/components/use-form";
import { Button, ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

/** The fields, a place for problems, and the two buttons. Shared by the forms for events and videos. */
export function FormBody({
  form: { formProps, problem, isBusy },
  submitLabel,
  busyLabel,
  cancelHref,
  children,
}: {
  form: ReturnType<typeof useForm>;
  submitLabel: string;
  busyLabel: string;
  cancelHref: string;
  children: ReactNode;
}) {
  // Next.js keeps a page in memory after leaving it. This id is new for every fresh visit, so the form starts
  // empty then. With the back button the id stays the same, and what was typed is still there.
  const { bfcacheId } = useRouter();

  return (
    <form key={bfcacheId} {...formProps} className="max-w-xl">
      <div className="space-y-6">{children}</div>
      {/* role="alert" makes screen readers read the message out when it appears. */}
      <div role="alert" className="mt-6 empty:hidden">
        {problem && <Notice tone="error">{problem}</Notice>}
      </div>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button type="submit" busyLabel={isBusy ? busyLabel : undefined}>
          {submitLabel}
        </Button>
        <ButtonLink variant="secondary" href={cancelHref}>
          Cancel
        </ButtonLink>
      </div>
    </form>
  );
}
