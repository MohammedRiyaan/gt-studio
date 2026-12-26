"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";

/**
 * A question that needs an answer before going on. It uses the browser's own <dialog>,
 * which keeps the keyboard inside, closes with Esc or the phone's back button, and then
 * returns to the button that opened it.
 * Add data-autofocus to the safe button (such as "Keep it") when the other one deletes something.
 */
export function Dialog({
  open,
  onClose,
  title,
  actions,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  actions: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) {
      dialog?.showModal();
      dialog?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      // Phones: near the bottom, within reach of a thumb. Bigger screens: in the middle.
      className="dialog m-auto mb-[max(1rem,env(safe-area-inset-bottom))] max-h-[85dvh] w-[calc(100%-2rem)] max-w-md rounded-card bg-surface p-6 text-ink shadow-overlay sm:mb-auto"
    >
      <h2 id={titleId} className="heading">
        {title}
      </h2>
      <div className="mt-2 text-muted">{children}</div>
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">{actions}</div>
    </dialog>
  );
}
