'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CompareCourseOption } from '@/lib/courseCompare';
import {
  buildCompareCatalogOptions,
  parseCompareCatalog,
  parseCourseCompareSelection,
  parseProvisionalCourseCompareSelection,
  readCourseCompareQuery,
  replaceCourseCompareQuery,
  type CompareCatalog,
  type CompareSelection,
  type CompareSelectionIssue,
} from '@/lib/compareSelection';
import { courseDataUrl } from '@/lib/courseDataUrl';
import { focusCompareTrigger } from '@/lib/compareFocus';
import {
  tightenCourseCompareRobots,
  type CourseCompareRobotsHandle,
} from '@/lib/courseCompareMetadata';
import { isActiveCourseRoute } from '@/lib/courseRoute';

type CatalogStatus = 'idle' | 'loading' | 'ready' | 'unavailable';
type HistoryMode = 'push' | 'replace';
type LocationSyncKind = 'initial' | 'traversal';

export interface CourseCompareRouteController {
  open: boolean;
  mounted: boolean;
  selection: string[];
  issues: CompareSelectionIssue[];
  catalog: CompareCourseOption[];
  catalogAvailable: boolean;
  catalogLoading: boolean;
  catalogRevision: number;
  locationVersion: number;
  openCompare: () => void;
  closeCompare: () => void;
  onSelectionChange: (ids: string[]) => void;
  retryCatalog: () => void;
}

/**
 * Owns comparison visibility, ordered permitted selection, catalog loading,
 * URL history, metadata and explicit-close focus for one course route.
 * Lazy children receive this state as controlled props and never write URLs.
 */
export function useCourseCompareRoute(
  courseId: string,
  triggerRef: { current: HTMLButtonElement | null },
): CourseCompareRouteController {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [selection, setSelection] = useState<string[]>([courseId]);
  const [issues, setIssues] = useState<CompareSelectionIssue[]>([]);
  const [catalog, setCatalog] = useState<CompareCourseOption[]>([]);
  const [catalogStatus, setCatalogStatus] = useState<CatalogStatus>('idle');
  const [catalogRevision, setCatalogRevision] = useState(0);
  const [locationVersion, setLocationVersion] = useState(0);

  const openRef = useRef(open);
  const mountedRef = useRef(mounted);
  const selectionRef = useRef(selection);
  const catalogStatusRef = useRef<CatalogStatus>(catalogStatus);
  const catalogMapRef = useRef<CompareCatalog | null>(null);
  const catalogControllerRef = useRef<AbortController | null>(null);
  const catalogRequestIdRef = useRef(0);
  const pendingRawRef = useRef<string | string[] | null>(null);
  const restoreFocusRef = useRef(false);
  const metadataHandleRef = useRef<CourseCompareRobotsHandle | null>(null);
  const initializedCourseRef = useRef<string | null>(null);
  const aliveRef = useRef(true);

  openRef.current = open;
  mountedRef.current = mounted;
  selectionRef.current = selection;
  catalogStatusRef.current = catalogStatus;

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const writeCompareUrl = useCallback(
    (ids: string[], visible: boolean, mode: HistoryMode) => {
      if (typeof window === 'undefined') return;
      if (!isActiveCourseRoute(courseId)) return;
      const nextSearch = replaceCourseCompareQuery(
        window.location.search,
        ids,
        visible,
      );
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      const next = `${window.location.pathname}${nextSearch}${window.location.hash}`;
      if (current === next) return;
      if (mode === 'push') {
        window.history.pushState(window.history.state, '', next);
      } else {
        window.history.replaceState(window.history.state, '', next);
      }
    },
    [courseId],
  );

  const applyParsedSelection = useCallback((parsed: CompareSelection) => {
    pendingRawRef.current = null;
    selectionRef.current = parsed.ids;
    setSelection(parsed.ids);
    setIssues(parsed.issues);
  }, []);

  const applyCatalogSelectionToActiveRoute = useCallback(
    (parsedCatalog: CompareCatalog) => {
      if (!isActiveCourseRoute(courseId)) return;
      const input =
        pendingRawRef.current !== null
          ? pendingRawRef.current
          : selectionRef.current.join(',');
      const parsed = parseCourseCompareSelection(
        input,
        parsedCatalog,
        courseId,
      );
      applyParsedSelection(parsed);
      if (openRef.current) {
        writeCompareUrl(parsed.ids, true, 'replace');
      }
    },
    [applyParsedSelection, courseId, writeCompareUrl],
  );

  const startCatalog = useCallback(
    (force = false) => {
      if (typeof window === 'undefined') return;
      if (!isActiveCourseRoute(courseId)) return;
      if (
        !force &&
        (catalogStatusRef.current === 'loading' ||
          catalogStatusRef.current === 'ready')
      ) {
        return;
      }
      if (catalogControllerRef.current) {
        catalogControllerRef.current.abort();
      }
      const controller = new AbortController();
      const requestId = ++catalogRequestIdRef.current;
      catalogControllerRef.current = controller;
      catalogStatusRef.current = 'loading';
      setCatalogStatus('loading');

      void (async () => {
        try {
          const response = await fetch(courseDataUrl('static/courses.json'), {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          });
          if (!response.ok) {
            throw new Error(`Catalog request failed: ${response.status}`);
          }
          const parsedCatalog = parseCompareCatalog(await response.json());
          if (!parsedCatalog) throw new Error('Invalid catalog response');
          if (
            controller.signal.aborted ||
            requestId !== catalogRequestIdRef.current ||
            !aliveRef.current
          ) {
            return;
          }
          // Catalog data is route-independent. Store and settle it even if the
          // owning route is currently suspended; selection and URL effects
          // stay guarded below so another route is never touched.
          catalogControllerRef.current = null;
          catalogMapRef.current = parsedCatalog;
          const options = buildCompareCatalogOptions(parsedCatalog);
          setCatalog(options);
          setCatalogRevision((revision) => revision + 1);
          catalogStatusRef.current = 'ready';
          setCatalogStatus('ready');
          applyCatalogSelectionToActiveRoute(parsedCatalog);
        } catch {
          if (
            controller.signal.aborted ||
            requestId !== catalogRequestIdRef.current ||
            !aliveRef.current
          ) {
            return;
          }
          catalogControllerRef.current = null;
          catalogMapRef.current = null;
          setCatalog([]);
          catalogStatusRef.current = 'unavailable';
          setCatalogStatus('unavailable');
        }
      })();
    },
    [applyCatalogSelectionToActiveRoute, courseId],
  );

  const syncFromLocation = useCallback(
    (kind: LocationSyncKind) => {
      if (typeof window === 'undefined') return;
      if (!isActiveCourseRoute(courseId)) {
        if (kind === 'traversal') {
          restoreFocusRef.current = false;
          setLocationVersion((version) => version + 1);
        }
        return;
      }

      if (kind === 'traversal') restoreFocusRef.current = false;
      const raw = readCourseCompareQuery(window.location.search);
      if (raw !== null) {
        pendingRawRef.current = raw;
        const provisional = parseProvisionalCourseCompareSelection(
          raw,
          courseId,
        );
        selectionRef.current = provisional;
        setSelection(provisional);
        setIssues([]);
        openRef.current = true;
        setOpen(true);
        mountedRef.current = true;
        setMounted(true);

        if (
          catalogStatusRef.current === 'ready' &&
          catalogMapRef.current !== null
        ) {
          applyCatalogSelectionToActiveRoute(catalogMapRef.current);
        } else if (catalogStatusRef.current === 'idle') {
          startCatalog();
        }
      } else {
        openRef.current = false;
        setOpen(false);
        if (
          catalogStatusRef.current === 'ready' &&
          catalogMapRef.current !== null &&
          pendingRawRef.current !== null
        ) {
          applyCatalogSelectionToActiveRoute(catalogMapRef.current);
        }
      }

      if (kind === 'traversal') {
        setLocationVersion((version) => version + 1);
      }
    },
    [applyCatalogSelectionToActiveRoute, courseId, startCatalog],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onLocationChange = () => syncFromLocation('traversal');
    window.addEventListener('popstate', onLocationChange);
    window.addEventListener('hashchange', onLocationChange);

    if (initializedCourseRef.current !== courseId) {
      const isInitial = initializedCourseRef.current === null;
      initializedCourseRef.current = courseId;
      if (!isInitial) {
        catalogControllerRef.current?.abort();
        catalogStatusRef.current = 'idle';
        setCatalogStatus('idle');
        catalogMapRef.current = null;
        setCatalog([]);
        pendingRawRef.current = null;
        selectionRef.current = [courseId];
        setSelection([courseId]);
        setIssues([]);
        openRef.current = false;
        setOpen(false);
        mountedRef.current = false;
        setMounted(false);
        metadataHandleRef.current?.discard();
        metadataHandleRef.current = null;
      }
      syncFromLocation('initial');
    }

    return () => {
      window.removeEventListener('popstate', onLocationChange);
      window.removeEventListener('hashchange', onLocationChange);
    };
  }, [courseId, syncFromLocation]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isActiveCourseRoute(courseId)) return;
    if (open) {
      if (!metadataHandleRef.current) {
        metadataHandleRef.current = tightenCourseCompareRobots();
      }
    } else if (metadataHandleRef.current) {
      metadataHandleRef.current.restore();
      metadataHandleRef.current = null;
    }
  }, [courseId, open]);

  useEffect(
    () => () => {
      metadataHandleRef.current?.discard();
      metadataHandleRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (open) return;
    if (!restoreFocusRef.current) return;
    restoreFocusRef.current = false;
    if (!isActiveCourseRoute(courseId)) return;
    focusCompareTrigger(triggerRef.current);
  }, [courseId, open, triggerRef]);

  const openCompare = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (!isActiveCourseRoute(courseId)) return;
    restoreFocusRef.current = false;
    openRef.current = true;
    setOpen(true);
    mountedRef.current = true;
    setMounted(true);
    const ids =
      selectionRef.current.length > 0 ? selectionRef.current : [courseId];
    writeCompareUrl(ids, true, 'push');
    if (catalogStatusRef.current === 'idle') startCatalog();
  }, [courseId, startCatalog, writeCompareUrl]);

  const closeCompare = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (!isActiveCourseRoute(courseId)) return;
    restoreFocusRef.current = true;
    openRef.current = false;
    setOpen(false);
    writeCompareUrl([], false, 'push');
  }, [courseId, writeCompareUrl]);

  const retryCatalog = useCallback(() => {
    if (!isActiveCourseRoute(courseId)) return;
    startCatalog(true);
  }, [courseId, startCatalog]);

  const onSelectionChange = useCallback(
    (ids: string[]) => {
      if (typeof window === 'undefined') return;
      if (!isActiveCourseRoute(courseId)) return;
      if (!openRef.current) return;
      const normalized = catalogMapRef.current
        ? parseCourseCompareSelection(
            ids.join(','),
            catalogMapRef.current,
            courseId,
          ).ids
        : parseProvisionalCourseCompareSelection(ids.join(','), courseId);
      selectionRef.current = normalized;
      setSelection(normalized);
      setIssues([]);
      writeCompareUrl(normalized, true, 'push');
    },
    [courseId, writeCompareUrl],
  );

  return {
    open,
    mounted,
    selection,
    issues,
    catalog,
    catalogAvailable: catalogStatus === 'ready',
    catalogLoading: catalogStatus === 'loading',
    catalogRevision,
    locationVersion,
    openCompare,
    closeCompare,
    onSelectionChange,
    retryCatalog,
  };
}
