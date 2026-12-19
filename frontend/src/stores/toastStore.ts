import { create } from "zustand";

export type ToastTone = "info" | "success" | "warning" | "error";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
  durationMs: number;
}

interface ToastState {
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, "id" | "durationMs"> & { durationMs?: number }) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

const DEFAULT_DURATION_MS = 4500;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  pushToast: (input) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const durationMs = input.durationMs ?? DEFAULT_DURATION_MS;
    const next: ToastItem = {
      id,
      title: input.title,
      description: input.description,
      tone: input.tone,
      durationMs,
    };

    set((state) => ({ toasts: [...state.toasts.slice(-3), next] }));

    if (durationMs > 0) {
      window.setTimeout(() => {
        set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) }));
      }, durationMs);
    }

    return id;
  },
  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) }));
  },
  clearToasts: () => set({ toasts: [] }),
}));
