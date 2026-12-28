'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export const BOOKMARKS_STORAGE_KEY = 'omshub-bookmarks';
// Mantine's useLocalStorage event name keeps every bookmark control in sync.
const BOOKMARKS_EVENT = 'mantine-local-storage';

export interface CourseBookmarksState {
  ids: string[];
  hydrated: boolean;
  storageAvailable: boolean;
  toggle: (courseId: string) => void;
  remove: (courseId: string) => void;
}

function parseStoredBookmarks(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string' || entry.length === 0 || seen.has(entry)) {
      continue;
    }
    seen.add(entry);
    ids.push(entry);
  }
  return ids;
}

function readStoredBookmarks(): { ok: boolean; ids: string[] } {
  if (typeof window === 'undefined') return { ok: false, ids: [] };
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(BOOKMARKS_STORAGE_KEY);
  } catch {
    return { ok: false, ids: [] };
  }
  if (raw === null) return { ok: true, ids: [] };
  try {
    return { ok: true, ids: parseStoredBookmarks(JSON.parse(raw)) };
  } catch {
    return { ok: true, ids: [] };
  }
}

function writeStoredBookmarks(ids: string[]): boolean {
  try {
    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(ids));
    return true;
  } catch {
    return false;
  }
}

/**
 * Read and update the existing local bookmark list (`omshub-bookmarks`) shared
 * with the course action bar. Storage failures keep working in memory and are
 * surfaced through `storageAvailable` so the UI can say changes won't persist.
 */
export function useCourseBookmarks(): CourseBookmarksState {
  const [ids, setIds] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const idsRef = useRef<string[]>([]);

  const commit = useCallback((next: string[]) => {
    idsRef.current = next;
    setIds(next);
    const wrote = writeStoredBookmarks(next);
    setStorageAvailable(wrote);
    if (wrote) {
      window.dispatchEvent(
        new CustomEvent(BOOKMARKS_EVENT, {
          detail: { key: BOOKMARKS_STORAGE_KEY, value: next },
        }),
      );
    }
  }, []);

  useEffect(() => {
    const stored = readStoredBookmarks();
    idsRef.current = stored.ids;
    setIds(stored.ids);
    setStorageAvailable(stored.ok);
    setHydrated(true);

    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== BOOKMARKS_STORAGE_KEY) return;
      const next = readStoredBookmarks();
      idsRef.current = next.ids;
      setIds(next.ids);
      setStorageAvailable(next.ok);
    };
    const onLocalBookmarks = (event: Event) => {
      const detail = (event as CustomEvent<{ key?: string; value?: unknown }>)
        .detail;
      if (detail?.key !== BOOKMARKS_STORAGE_KEY) return;
      const next = parseStoredBookmarks(detail.value);
      idsRef.current = next;
      setIds(next);
    };

    window.addEventListener('storage', onStorage);
    window.addEventListener(BOOKMARKS_EVENT, onLocalBookmarks);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(BOOKMARKS_EVENT, onLocalBookmarks);
    };
  }, []);

  const toggle = useCallback(
    (courseId: string) => {
      const current = idsRef.current;
      const next = current.includes(courseId)
        ? current.filter((id) => id !== courseId)
        : [...current, courseId];
      commit(next);
    },
    [commit],
  );

  const remove = useCallback(
    (courseId: string) => {
      const current = idsRef.current;
      if (!current.includes(courseId)) return;
      commit(current.filter((id) => id !== courseId));
    },
    [commit],
  );

  return { ids, hydrated, storageAvailable, toggle, remove };
}
