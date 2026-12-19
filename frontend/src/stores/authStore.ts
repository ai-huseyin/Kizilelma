import { create } from "zustand";
import type { UserPublic, UserRole } from "../types/api";

interface AuthState {
  /** JWT access token kept strictly in memory (never written to localStorage). */
  accessToken: string | null;
  user: UserPublic | null;
  isHydrated: boolean;
  setSession: (accessToken: string, user: UserPublic) => void;
  setUser: (user: UserPublic) => void;
  clearSession: () => void;
  markHydrated: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  isHydrated: false,

  setSession: (accessToken, user) =>
    set({
      accessToken,
      user,
      isHydrated: true,
    }),

  setUser: (user) =>
    set({
      user,
    }),

  clearSession: () =>
    set({
      accessToken: null,
      user: null,
      isHydrated: true,
    }),

  markHydrated: () =>
    set({
      isHydrated: true,
    }),
}));

const ROLE_ORDER: Record<UserRole, number> = {
  visitor: 0,
  registered: 1,
  teacher: 2,
  admin: 3,
};

export function hasRequiredRole(
  userRole: UserRole | undefined | null,
  allowedRoles: readonly UserRole[],
): boolean {
  if (!userRole) return false;
  return allowedRoles.includes(userRole);
}

export function hasMinimumRole(
  userRole: UserRole | undefined | null,
  minRole: UserRole,
): boolean {
  if (!userRole) return false;
  return ROLE_ORDER[userRole] >= ROLE_ORDER[minRole];
}
