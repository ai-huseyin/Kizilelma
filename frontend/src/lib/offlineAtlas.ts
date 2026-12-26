import { mapApi } from "./api";
import { CRITICAL_TIMELINE_YEARS } from "../stores/mapStore";
import type { MapGeoJSONFeatureCollection } from "../types/api";

const DB_NAME = "kronoharita-offline-v1";
const DB_VERSION = 1;
const SNAPSHOT_STORE = "snapshots";
const META_STORE = "meta";
const ATLAS_META_KEY = "atlas_package_meta";

export interface OfflineAtlasMeta {
  downloadedAt: string;
  years: number[];
  zoom: number;
  featureCount: number;
  bytesEstimate: number;
}

export interface OfflineDownloadProgress {
  completed: number;
  total: number;
  currentYear: number;
  bytesEstimate: number;
}

interface StoredSnapshotRecord {
  key: string;
  year: number;
  zoomBucket: number;
  includeRoutes: boolean;
  savedAt: string;
  data: MapGeoJSONFeatureCollection;
}

function buildRecordKey(year: number, zoom: number, includeRoutes: boolean): string {
  const zoomBucket = zoom <= 4 ? 4 : zoom <= 6 ? 6 : 8;
  return `${year}:${zoomBucket}:${includeRoutes ? 1 : 0}`;
}

function getIndexedDB(): IDBFactory | null {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return null;
  }
  return window.indexedDB ?? null;
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  const idb = getIndexedDB();
  if (!idb) return Promise.resolve(null);

  return new Promise((resolve) => {
    try {
      const request = idb.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
          db.createObjectStore(SNAPSHOT_STORE, { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE);
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function runTransaction<T>(
  db: IDBDatabase,
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | null> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = executor(store);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Retrieves a previously cached public GeoJSON snapshot from IndexedDB.
 * Only public atlas snapshots are stored; no user-private data is cached.
 */
export async function getOfflineSnapshot(
  year: number,
  zoom: number,
  includeRoutes = true,
): Promise<MapGeoJSONFeatureCollection | null> {
  const db = await openOfflineDb();
  if (!db) return null;

  try {
    const exactKey = buildRecordKey(year, zoom, includeRoutes);
    const exact = await runTransaction<StoredSnapshotRecord | undefined>(
      db,
      SNAPSHOT_STORE,
      "readonly",
      (store) => store.get(exactKey),
    );
    if (exact?.data) {
      return exact.data;
    }

    // Fallback to default offline zoom bucket (5 -> bucket 6) if exact zoom bucket isn't stored
    const defaultBucketKey = buildRecordKey(year, 5, true);
    if (defaultBucketKey !== exactKey) {
      const fallback = await runTransaction<StoredSnapshotRecord | undefined>(
        db,
        SNAPSHOT_STORE,
        "readonly",
        (store) => store.get(defaultBucketKey),
      );
      if (fallback?.data) {
        return fallback.data;
      }
    }

    return null;
  } finally {
    db.close();
  }
}

export async function saveOfflineSnapshot(
  year: number,
  zoom: number,
  includeRoutes: boolean,
  data: MapGeoJSONFeatureCollection,
): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;

  try {
    const zoomBucket = zoom <= 4 ? 4 : zoom <= 6 ? 6 : 8;
    const record: StoredSnapshotRecord = {
      key: buildRecordKey(year, zoom, includeRoutes),
      year,
      zoomBucket,
      includeRoutes,
      savedAt: new Date().toISOString(),
      data,
    };
    await runTransaction(db, SNAPSHOT_STORE, "readwrite", (store) => store.put(record));
  } finally {
    db.close();
  }
}

export async function getOfflineAtlasMeta(): Promise<OfflineAtlasMeta | null> {
  const db = await openOfflineDb();
  if (!db) return null;

  try {
    const meta = await runTransaction<OfflineAtlasMeta | undefined>(
      db,
      META_STORE,
      "readonly",
      (store) => store.get(ATLAS_META_KEY),
    );
    return meta ?? null;
  } finally {
    db.close();
  }
}

export async function clearOfflineAtlas(): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;

  try {
    await runTransaction(db, SNAPSHOT_STORE, "readwrite", (store) => store.clear());
    await runTransaction(db, META_STORE, "readwrite", (store) => store.delete(ATLAS_META_KEY));
  } finally {
    db.close();
  }
}

/**
 * Downloads public 1200-1700 critical year GeoJSON snapshots into IndexedDB
 * for offline PWA & Capacitor APK usage.
 */
export async function downloadOfflineAtlas(
  years: readonly number[] = CRITICAL_TIMELINE_YEARS,
  zoom = 5,
  onProgress?: (progress: OfflineDownloadProgress) => void,
  signal?: AbortSignal,
): Promise<OfflineAtlasMeta> {
  const uniqueYears = Array.from(new Set(years)).sort((a, b) => a - b);
  let totalFeatures = 0;
  let bytesEstimate = 0;
  const savedYears: number[] = [];

  for (let i = 0; i < uniqueYears.length; i += 1) {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    const year = uniqueYears[i];
    const snapshot = await mapApi.getSnapshot({ year, zoom, includeRoutes: true }, signal);
    await saveOfflineSnapshot(year, zoom, true, snapshot);

    const serializedLength = JSON.stringify(snapshot).length;
    bytesEstimate += serializedLength;
    totalFeatures += snapshot.features.length;
    savedYears.push(year);

    onProgress?.({
      completed: i + 1,
      total: uniqueYears.length,
      currentYear: year,
      bytesEstimate,
    });
  }

  const meta: OfflineAtlasMeta = {
    downloadedAt: new Date().toISOString(),
    years: savedYears,
    zoom,
    featureCount: totalFeatures,
    bytesEstimate,
  };

  const db = await openOfflineDb();
  if (db) {
    try {
      await runTransaction(db, META_STORE, "readwrite", (store) =>
        store.put(meta, ATLAS_META_KEY),
      );
    } finally {
      db.close();
    }
  }

  return meta;
}
