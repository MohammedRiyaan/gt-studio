// What the website does while files are being uploaded: it keeps the phone's screen on, and it warns before the page is
// closed or reloaded, because that ends the uploads.
// Browsers keep the screen on only for pages with a secure address (https, or localhost). iPhones show no warning.

let isActive = false;
let screenLock: WakeLockSentinel | undefined;

export const isUploading = () => isActive;

export function setUploading(value: boolean) {
  if (value === isActive) return;
  isActive = value;
  if (isActive) {
    addEventListener("beforeunload", warn);
    // The browser gives up the lock when another app is opened, so ask again after coming back.
    document.addEventListener("visibilitychange", keepScreenOn);
    void keepScreenOn();
  } else {
    removeEventListener("beforeunload", warn);
    document.removeEventListener("visibilitychange", keepScreenOn);
    void screenLock?.release();
    screenLock = undefined;
  }
}

const warn = (event: BeforeUnloadEvent) => event.preventDefault();

async function keepScreenOn() {
  if (document.visibilityState !== "visible") return;
  try {
    const lock = await navigator.wakeLock?.request("screen");
    if (isActive) screenLock = lock;
    else void lock?.release(); // Everything was uploaded in the meantime.
  } catch {
    // The phone doesn't allow it, for example because the battery is low. Uploading works anyway.
  }
}
