"use client";

import type { ComponentProps } from "react";
import { PageError } from "@/components/page-error";

export default function AppError(props: ComponentProps<typeof PageError>) {
  return (
    <div className="edges">
      <PageError {...props} />
    </div>
  );
}
