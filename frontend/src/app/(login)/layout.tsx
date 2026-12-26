import { Suspense } from "react";
import { Counters, LoginScene } from "@/components/scene/login-scene";
import { countMadeVideos } from "@/lib/made-videos";

// The frame around the login pages: the sunrise, the two counters, and the form in front of it.
export default function LoginLayout({ children }: LayoutProps<"/">) {
  return (
    <LoginScene
      counters={
        <Suspense>
          <MadeVideos />
        </Suspense>
      }
    >
      {children}
    </LoginScene>
  );
}

/** The page is shown right away, and doesn't wait for the database. The numbers follow. */
function MadeVideos() {
  return <Counters made={countMadeVideos()} />;
}
