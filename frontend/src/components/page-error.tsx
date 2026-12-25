"use client";

import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/page-states";

/** Next.js shows this when a page couldn't be made, for example because the database didn't answer. */
export function PageError({ retry }: { retry: () => void }) {
  return (
    <ErrorState
      title="This page couldn't load"
      action={
        <Button icon={<RotateCw aria-hidden="true" />} onClick={() => retry()}>
          Try again
        </Button>
      }
    >
      Check your internet and try again. If it keeps happening, the database may be paused: open
      your project on supabase.com to wake it up.
    </ErrorState>
  );
}
