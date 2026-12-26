"use client";

import Image from "next/image";
import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from "react";
import { ThemeSwitch } from "@/components/theme-switch";
import type { MadeVideos } from "@/lib/made-videos";
import { watchTheme } from "@/lib/theme";
import { createSunrise } from "./sunrise";

type Scene = { startCounters: () => void; leave: () => Promise<void> };
const SceneContext = createContext<Scene>({ startCounters: () => {}, leave: async () => {} });

/** const { leave } = useScene(); await leave(); flies into the light, after logging in worked. */
export const useScene = () => useContext(SceneContext);

/** The sunrise behind all login pages. It stays while the form changes, for example to "Forgot password?". */
export function LoginScene({ counters, children }: { counters: ReactNode; children: ReactNode }) {
  const scene = useRef<HTMLElement>(null);
  const sunrise = useRef<ReturnType<typeof createSunrise>>(undefined);
  const hasCounters = useRef(false);

  useEffect(() => {
    const created = createSunrise(scene.current!);
    sunrise.current = created;
    if (hasCounters.current) created.startCounters();
    const stopWatching = watchTheme(created.repaint);
    return () => {
      stopWatching();
      created.stop();
      sunrise.current = undefined;
    };
  }, []);

  // The numbers can be ready before or after the scene.
  const startCounters = useCallback(() => {
    hasCounters.current = true;
    sunrise.current?.startCounters();
  }, []);
  const leave = useCallback(async () => {
    scene.current?.classList.add("is-leaving");
    await sunrise.current?.leave();
  }, []);

  return (
    <SceneContext value={{ startCounters, leave }}>
      <main ref={scene} className="scene">
        <canvas aria-hidden="true" />
        <div className="above">
          <Image
            src="/logo/crest-640.webp"
            alt="Golden Threshold High School, Warangal"
            width={640}
            height={640}
            preload
            className="crest"
          />
          <Gate />
          <canvas aria-hidden="true" className="front" />
        </div>
        {counters}
        <div className="login-form">{children}</div>
        <ThemeSwitch onlyIcon className="theme-round" iconClassName="size-5" />
      </main>
    </SceneContext>
  );
}

/** The gate of a thousand pillars in Warangal, small and far away */
function Gate() {
  return (
    <svg className="gate" viewBox="0 0 200 172" aria-hidden="true">
      <path d="M22 172V164H26V72H38V164H42V172ZM50 172V164H54V72H66V164H70V172ZM130 172V164H134V72H146V164H150V172ZM158 172V164H162V72H174V164H178V172ZM22 118H70V124H22ZM130 118H178V124H130ZM10 58H190L184 72H16ZM28 40H40V58H28ZM60 40H72V58H60ZM94 40H106V58H94ZM128 40H140V58H128ZM160 40H172V58H160ZM2 26H198L190 40H10ZM66 72C68 92 82 90 88 72ZM134 72C132 92 118 90 112 72ZM26 72C24 90 12 88 12 72ZM174 72C176 90 188 88 188 72ZM40 26 48 12 56 26ZM66 26 74 10 82 26ZM90 26 100 2 110 26ZM118 26 126 10 134 26ZM144 26 152 12 160 26Z" />
    </svg>
  );
}

/** How many videos were made. A kind of video that doesn't exist yet is left out, so the page never boasts with a zero. */
export function Counters({ made }: { made: Promise<MadeVideos | undefined> }) {
  const totals = use(made);
  const { startCounters } = useScene();
  useEffect(() => startCounters(), [startCounters]);
  if (!totals) return null;
  return (
    <div className="counts">
      <Counter total={totals.reels} one="Reel made" many="Reels made" />
      <Counter total={totals.youtubeVideos} one="YouTube video made" many="YouTube videos made" />
    </div>
  );
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

function Counter({ total, one, many }: { total: number; one: string; many: string }) {
  if (total === 0) return null;
  const text = total === 1 ? one : many;
  return (
    <p>
      <span className="sr-only">
        {total} {text}
      </span>
      {/* One wheel for each digit. The scene turns them. */}
      <span className="number" data-total={total} aria-hidden="true">
        {[...String(total)].map((_, place) => (
          <span key={place} className="wheel">
            <span data-strip>
              {DIGITS.map((digit, i) => (
                <b key={i}>{digit}</b>
              ))}
            </span>
          </span>
        ))}
      </span>
      <span aria-hidden="true">{text}</span>
    </p>
  );
}
