import { create } from "zustand";

export const MAP_MIN_YEAR = 1200;
export const MAP_MAX_YEAR = 1700;
export const DEFAULT_ATLAS_YEAR = 1453;

export const CRITICAL_TIMELINE_YEARS: readonly number[] = [
  1243, 1299, 1402, 1453, 1517, 1526, 1571, 1683, 1699,
];

export type PlaybackSpeed = 1 | 2 | 5;

export interface MapLayerVisibility {
  borders: boolean;
  events: boolean;
  routes: boolean;
  labels: boolean;
}

export type MapLayerKey = keyof MapLayerVisibility;

export interface MapState {
  year: number;
  compareYear: number | null;
  compareSplitPercent: number;
  zoom: number;
  isPlaying: boolean;
  playbackSpeed: PlaybackSpeed;
  layers: MapLayerVisibility;
  colorBlindMode: boolean;
  selectedStateSlug: string | null;
  selectedEventSlug: string | null;

  setYear: (year: number) => void;
  stepYear: (delta: number) => void;
  setCompareYear: (year: number | null) => void;
  toggleCompareMode: () => void;
  setCompareSplitPercent: (percent: number) => void;
  setZoom: (zoom: number) => void;
  setIsPlaying: (playing: boolean) => void;
  togglePlaying: () => void;
  setPlaybackSpeed: (speed: PlaybackSpeed) => void;
  toggleLayer: (layer: MapLayerKey) => void;
  setLayerVisibility: (layer: MapLayerKey, visible: boolean) => void;
  toggleColorBlindMode: () => void;
  selectState: (slug: string | null) => void;
  selectEvent: (slug: string | null) => void;
  clearSelection: () => void;
  resetMapState: () => void;
}

export function clampYear(year: number): number {
  if (!Number.isFinite(year)) return DEFAULT_ATLAS_YEAR;
  return Math.max(MAP_MIN_YEAR, Math.min(MAP_MAX_YEAR, Math.round(year)));
}

function clampSplit(percent: number): number {
  if (!Number.isFinite(percent)) return 50;
  return Math.max(10, Math.min(90, percent));
}

const INITIAL_STATE = {
  year: DEFAULT_ATLAS_YEAR,
  compareYear: null as number | null,
  compareSplitPercent: 50,
  zoom: 5,
  isPlaying: false,
  playbackSpeed: 1 as PlaybackSpeed,
  layers: {
    borders: true,
    events: true,
    routes: true,
    labels: true,
  },
  colorBlindMode: false,
  selectedStateSlug: null as string | null,
  selectedEventSlug: null as string | null,
};

export const useMapStore = create<MapState>((set) => ({
  ...INITIAL_STATE,

  setYear: (year) => set({ year: clampYear(year) }),

  stepYear: (delta) =>
    set((state) => {
      const next = clampYear(state.year + delta);
      const shouldStop = state.isPlaying && next >= MAP_MAX_YEAR && delta > 0;
      return {
        year: next,
        isPlaying: shouldStop ? false : state.isPlaying,
      };
    }),

  setCompareYear: (year) =>
    set({
      compareYear: year === null ? null : clampYear(year),
      isPlaying: year !== null ? false : undefined,
    }),

  toggleCompareMode: () =>
    set((state) => {
      if (state.compareYear !== null) {
        return { compareYear: null };
      }
      const fallbackCompare =
        state.year >= 1453 ? clampYear(state.year - 100) : clampYear(state.year + 100);
      return {
        compareYear: fallbackCompare === state.year ? 1299 : fallbackCompare,
        compareSplitPercent: 50,
        isPlaying: false,
      };
    }),

  setCompareSplitPercent: (percent) => set({ compareSplitPercent: clampSplit(percent) }),

  setZoom: (zoom) =>
    set({ zoom: Math.max(2, Math.min(12, Math.round(zoom))) }),

  setIsPlaying: (isPlaying) => set({ isPlaying }),

  togglePlaying: () =>
    set((state) => {
      if (!state.isPlaying && state.year >= MAP_MAX_YEAR) {
        return { year: MAP_MIN_YEAR, isPlaying: true, compareYear: null };
      }
      return {
        isPlaying: !state.isPlaying,
        compareYear: !state.isPlaying ? null : state.compareYear,
      };
    }),

  setPlaybackSpeed: (playbackSpeed) => set({ playbackSpeed }),

  toggleLayer: (layer) =>
    set((state) => ({
      layers: {
        ...state.layers,
        [layer]: !state.layers[layer],
      },
    })),

  setLayerVisibility: (layer, visible) =>
    set((state) => ({
      layers: {
        ...state.layers,
        [layer]: visible,
      },
    })),

  toggleColorBlindMode: () =>
    set((state) => ({ colorBlindMode: !state.colorBlindMode })),

  selectState: (slug) =>
    set({
      selectedStateSlug: slug,
      selectedEventSlug: null,
    }),

  selectEvent: (slug) =>
    set({
      selectedEventSlug: slug,
      selectedStateSlug: null,
    }),

  clearSelection: () =>
    set({
      selectedStateSlug: null,
      selectedEventSlug: null,
    }),

  resetMapState: () =>
    set({
      ...INITIAL_STATE,
      layers: { ...INITIAL_STATE.layers },
    }),
}));
