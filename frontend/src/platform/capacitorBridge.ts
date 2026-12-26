import { App as CapacitorApp } from "@capacitor/app";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { isNativeMobilePlatform } from "./authStorage";

export type BackOverlayHandler = () => boolean;

const overlayHandlers: BackOverlayHandler[] = [];

/**
 * Registers a LIFO overlay/modal/drawer closer for Android hardware back button.
 * The handler should return `true` if it closed an active overlay, `false` otherwise.
 */
export function registerBackOverlayHandler(handler: BackOverlayHandler): () => void {
  overlayHandlers.push(handler);
  return () => {
    const idx = overlayHandlers.lastIndexOf(handler);
    if (idx !== -1) {
      overlayHandlers.splice(idx, 1);
    }
  };
}

export function consumeTopBackOverlay(): boolean {
  for (let i = overlayHandlers.length - 1; i >= 0; i -= 1) {
    if (overlayHandlers[i]()) {
      return true;
    }
  }
  return false;
}

export async function syncNativeThemeChrome(theme: "light" | "dark"): Promise<void> {
  if (!isNativeMobilePlatform()) return;
  try {
    await StatusBar.setStyle({
      style: theme === "dark" ? Style.Dark : Style.Light,
    });
    await StatusBar.setBackgroundColor({
      color: theme === "dark" ? "#121417" : "#F6F2E9",
    });
  } catch {
    // Ignore when running outside native Android/iOS shell
  }
}

export interface InitCapacitorOptions {
  getCurrentPath: () => string;
  navigateBack: () => void;
  onExitPrompt: () => void;
}

/**
 * Initializes Capacitor native plugins (SplashScreen, StatusBar, Android back-stack).
 * Returns a cleanup function for React effects.
 */
export function initCapacitorBridge({
  getCurrentPath,
  navigateBack,
  onExitPrompt,
}: InitCapacitorOptions): () => void {
  if (!isNativeMobilePlatform()) {
    return () => {};
  }

  let lastBackPressAt = 0;
  let removed = false;
  let handleRef: { remove: () => Promise<void> } | null = null;

  void SplashScreen.hide().catch(() => undefined);

  void CapacitorApp.addListener("backButton", ({ canGoBack }) => {
    if (consumeTopBackOverlay()) {
      return;
    }

    const currentPath = getCurrentPath();
    if (currentPath !== "/" && canGoBack) {
      navigateBack();
      return;
    }

    const now = Date.now();
    if (now - lastBackPressAt < 2000) {
      void CapacitorApp.exitApp();
      return;
    }

    lastBackPressAt = now;
    onExitPrompt();
  })
    .then((listener) => {
      if (removed) {
        void listener.remove();
      } else {
        handleRef = listener;
      }
    })
    .catch(() => undefined);

  return () => {
    removed = true;
    if (handleRef) {
      void handleRef.remove();
    }
  };
}
