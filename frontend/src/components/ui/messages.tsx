"use client";

import { CircleAlert, CircleCheck, X } from "lucide-react";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";

type Message = { id: number; tone: "success" | "error"; text: string };
type ShowMessage = (text: string, tone?: Message["tone"]) => void;

const MessageContext = createContext<ShowMessage>(() => {});

/** const showMessage = useMessage(); showMessage("Event saved"); */
export const useMessage = () => useContext(MessageContext);

let nextId = 1;

/** Wrap the app in this once. It shows short messages above the page and its menu. */
export function MessageProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Message[]>([]);

  const show = useCallback<ShowMessage>((text, tone = "success") => {
    // Keep at most three, so messages never cover the whole phone screen.
    setMessages((current) => [...current.slice(-2), { id: nextId++, tone, text }]);
  }, []);
  const remove = useCallback((id: number) => {
    setMessages((current) => current.filter((message) => message.id !== id));
  }, []);

  return (
    <MessageContext value={show}>
      {children}
      {/* aria-live: screen readers read out each new message without moving the keyboard's place. */}
      <div
        role="region"
        aria-label="Messages"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-2 md:right-6 md:bottom-6 md:left-auto md:items-end"
      >
        {messages.map((message) => (
          <MessageBox key={message.id} message={message} onRemove={remove} />
        ))}
      </div>
    </MessageContext>
  );
}

function MessageBox({ message, onRemove }: { message: Message; onRemove: (id: number) => void }) {
  const { id, tone, text } = message;
  const [isHeld, setIsHeld] = useState(false);

  // Good news leaves after 6 seconds, unless someone is pointing at it. Problems stay until closed.
  useEffect(() => {
    if (tone === "error" || isHeld) return;
    const timer = setTimeout(() => onRemove(id), 6000);
    return () => clearTimeout(timer);
  }, [id, tone, isHeld, onRemove]);

  const Icon = tone === "error" ? CircleAlert : CircleCheck;
  return (
    <div
      onPointerEnter={() => setIsHeld(true)}
      onPointerLeave={() => setIsHeld(false)}
      onFocus={() => setIsHeld(true)}
      onBlur={() => setIsHeld(false)}
      className={`pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-control py-1 pr-1 pl-4 shadow-overlay transition-[opacity,translate] duration-200 md:w-auto md:min-w-80 starting:opacity-0 motion-safe:starting:translate-y-3 ${
        tone === "error"
          ? "on-dark bg-danger-fill text-white"
          : "on-dark bg-navy text-white dark:bg-gold dark:text-navy"
      }`}
    >
      <Icon
        aria-hidden="true"
        className={`size-5 shrink-0 ${tone === "error" ? "" : "text-gold dark:text-navy"}`}
      />
      <p className="min-w-0 flex-1 py-2 font-medium wrap-anywhere">{text}</p>
      <button
        type="button"
        aria-label="Close message"
        onClick={() => onRemove(id)}
        className="flex size-11 shrink-0 items-center justify-center rounded-control transition-colors hover:bg-white/15 focus-visible:outline-current!"
      >
        <X aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}
