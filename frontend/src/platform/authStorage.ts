interface CapacitorPreferencesPlugin {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
  remove(options: { key: string }): Promise<void>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    Preferences?: CapacitorPreferencesPlugin;
  };
}

const MOBILE_REFRESH_KEY = "kronoharita_refresh_token";

function getCapacitor(): CapacitorGlobal | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
}

export function isNativeMobilePlatform(): boolean {
  const cap = getCapacitor();
  return Boolean(cap?.isNativePlatform && cap.isNativePlatform());
}

export interface AuthStorageAdapter {
  readonly isMobile: boolean;
  getRefreshToken(): Promise<string | null>;
  setRefreshToken(token: string): Promise<void>;
  clearRefreshToken(): Promise<void>;
}

/**
 * Platform-aware refresh token adapter:
 * - Web: HttpOnly cookie managed exclusively by the backend. Never writes tokens to localStorage.
 * - Capacitor Android/iOS: Persists rotating refresh token via Capacitor Preferences plugin.
 */
export const authStorage: AuthStorageAdapter = {
  get isMobile(): boolean {
    return isNativeMobilePlatform();
  },

  async getRefreshToken(): Promise<string | null> {
    if (!isNativeMobilePlatform()) {
      return null;
    }
    const prefs = getCapacitor()?.Plugins?.Preferences;
    if (!prefs) return null;
    const result = await prefs.get({ key: MOBILE_REFRESH_KEY });
    return result.value ?? null;
  },

  async setRefreshToken(token: string): Promise<void> {
    if (!isNativeMobilePlatform()) {
      return;
    }
    const prefs = getCapacitor()?.Plugins?.Preferences;
    if (!prefs) return;
    await prefs.set({ key: MOBILE_REFRESH_KEY, value: token });
  },

  async clearRefreshToken(): Promise<void> {
    if (!isNativeMobilePlatform()) {
      return;
    }
    const prefs = getCapacitor()?.Plugins?.Preferences;
    if (!prefs) return;
    await prefs.remove({ key: MOBILE_REFRESH_KEY });
  },
};
