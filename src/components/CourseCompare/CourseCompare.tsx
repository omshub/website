'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAlertCircle,
  IconCopy,
  IconListCheck,
  IconRefresh,
  IconX,
} from '@tabler/icons-react';
import tools from '@/components/StudentTools.module.css';
import {
  COMPARE_MAX_COURSES,
  buildCompareApiPath,
  buildCompareCatalogOptions,
  buildCourseComparePath,
  parseCompareCatalog,
  parseCourseCompareSelection,
  readCourseCompareQuery,
  replaceCourseCompareQuery,
  type CompareCatalog,
  type CompareSelectionIssue,
} from '@/lib/compareSelection';
import { courseDataUrl } from '@/lib/courseDataUrl';
import {
  getCompareWorkloadTotal,
  isComparePayload,
  type CompareCourseOption,
  type CompareCourseRow,
  type ComparePayload,
} from '@/lib/courseCompare';
import { useCourseBookmarks } from '@/lib/useCourseBookmarks';
import CompareCourseCard from './CompareCourseCard';
import SavedShortlist from './SavedShortlist';
import styles from './CourseCompare.module.css';

interface CourseCompareProps {
  anchorCourseId: string;
  onClose: () => void;
  onSelectionChange?: (ids: string[]) => void;
  /** Current comparison visibility, owned by the course page URL. */
  open?: boolean;
  /** Increments on history/hash navigation so the panel re-reads the URL. */
  locationVersion?: number;
  /** Increments only when the page's Compare button explicitly opens the panel. */
  openRevision?: number;
  /** Optional preloaded data for focused component tests. */
  catalog?: CompareCourseOption[];
  initialSelection?: string[];
  initialCompare?: ComparePayload | null;
  initialIssues?: CompareSelectionIssue[];
  catalogAvailable?: boolean;
}

function WorkloadSummary({ compare }: { compare: ComparePayload }) {
  const total = getCompareWorkloadTotal(compare.courses);
  const value = !compare.statsAvailable
    ? 'Unavailable'
    : total.sum === null
      ? 'Not reported'
      : `${total.sum.toFixed(1)} h/wk`;

  return (
    <section
      className={styles.panel}
      aria-labelledby='workload-total-title'
      data-compare-workload-total
    >
      <div className={styles.summaryHeader}>
        <h2 className={styles.sectionTitle} id='workload-total-title'>
          Known workload total
        </h2>
        <span className={styles.summaryValue} data-workload-total>
          {value}
        </span>
      </div>
      {!compare.statsAvailable ? (
        <p className={styles.muted}>
          Workload averages are unavailable right now.
        </p>
      ) : total.sum === null ? (
        <p className={styles.muted}>
          None of the compared courses reports an average workload.
        </p>
      ) : (
        <p className={styles.muted}>
          Sum of the reported average workloads for {total.knownCount} of{' '}
          {total.totalCount} compared course
          {total.totalCount === 1 ? '' : 's'}. Courses without a reported
          average are not counted.
        </p>
      )}
      <p className={styles.muted}>
        This total is not a prediction of your weekly load. Comparing courses
        does not guarantee they can be paired or offered together in the same
        term; check the official schedule before planning your term.
      </p>
    </section>
  );
}

export default function CourseCompare({
  anchorCourseId,
  onClose,
  onSelectionChange,
  open = true,
  locationVersion = 0,
  openRevision = 0,
  catalog: preloadedCatalog,
  initialSelection,
  initialCompare = null,
  initialIssues = [],
  catalogAvailable: preloadedCatalogAvailable = true,
}: CourseCompareProps) {
  const preloaded = preloadedCatalog !== undefined;
  const [catalog, setCatalog] = useState<CompareCourseOption[]>(
    preloadedCatalog ?? [],
  );
  const [catalogAvailable, setCatalogAvailable] = useState(
    preloadedCatalogAvailable,
  );
  const [selection, setSelection] = useState<string[]>(
    initialSelection ?? [anchorCourseId],
  );
  const [compare, setCompare] = useState<ComparePayload | null>(initialCompare);
  const [issues, setIssues] = useState<CompareSelectionIssue[]>(initialIssues);
  const [initialLoading, setInitialLoading] = useState(!preloaded);
  const [loading, setLoading] = useState(!preloaded);
  const [error, setError] = useState<string | null>(null);
  const [pickerValue, setPickerValue] = useState('');
  const [pickerFilter, setPickerFilter] = useState('');
  const [origin, setOrigin] = useState('');
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>(
    'idle',
  );

  const requestRef = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const catalogRequestRef = useRef<AbortController | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const catalogRef = useRef<CompareCatalog | null>(null);
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const pendingRawRef = useRef<string | string[] | null>(null);
  const initializedRef = useRef(false);
  const handledLocationVersionRef = useRef(locationVersion);
  const handledOpenRevisionRef = useRef(openRevision);
  const compareCacheRef = useRef(new Map<string, ComparePayload>());
  const removeButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const coursePickerRef = useRef<HTMLSelectElement>(null);
  const filterInputRef = useRef<HTMLInputElement>(null);
  const chooseHeadingRef = useRef<HTMLHeadingElement>(null);
  const selectionNoticeRef = useRef<HTMLParagraphElement>(null);
  const panelHeadingRef = useRef<HTMLHeadingElement>(null);
  const pendingFocusRef = useRef<{ courseId: string | null } | null>(null);
  const onSelectionChangeRef = useRef(onSelectionChange);
  const bookmarks = useCourseBookmarks();

  useEffect(() => {
    onSelectionChangeRef.current = onSelectionChange;
  }, [onSelectionChange]);

  const syncUrl = useCallback(
    (ids: string[], mode: 'push' | 'replace' = 'push') => {
      if (typeof window === 'undefined' || !openRef.current) return;
      const nextSearch = replaceCourseCompareQuery(
        window.location.search,
        ids,
        true,
      );
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      const next = `${window.location.pathname}${nextSearch}${window.location.hash}`;
      if (current !== next) {
        if (mode === 'push') {
          window.history.pushState(window.history.state, '', next);
        } else {
          window.history.replaceState(window.history.state, '', next);
        }
      }
    },
    [],
  );

  const fetchCatalog = useCallback(async (signal: AbortSignal) => {
    const response = await fetch(courseDataUrl('static/courses.json'), {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok)
      throw new Error(`Catalog request failed: ${response.status}`);
    const rawCatalog: unknown = await response.json();
    const parsedCatalog = parseCompareCatalog(rawCatalog);
    if (!parsedCatalog) throw new Error('Invalid catalog response');
    return parsedCatalog;
  }, []);

  const focusAddControl = useCallback(() => {
    const addButton = addButtonRef.current;
    if (addButton && !addButton.disabled) {
      addButton.focus();
      return;
    }
    const coursePicker = coursePickerRef.current;
    if (coursePicker && !coursePicker.disabled) {
      coursePicker.focus();
      return;
    }
    if (filterInputRef.current) {
      filterInputRef.current.focus();
      return;
    }
    const fallback =
      selectionNoticeRef.current ??
      chooseHeadingRef.current ??
      panelHeadingRef.current;
    fallback?.focus();
  }, []);

  const loadCompare = useCallback(
    async (ids: string[], options?: { bypassCache?: boolean }) => {
      controllerRef.current?.abort();
      controllerRef.current = null;
      const requestId = ++requestRef.current;

      if (ids.length === 0) {
        setCompare(null);
        setLoading(false);
        setError(null);
        return;
      }

      const cacheKey = ids.join(',');
      if (!options?.bypassCache) {
        const cached = compareCacheRef.current.get(cacheKey);
        if (cached) {
          setCompare(cached);
          setLoading(false);
          setError(null);
          return;
        }
      }

      const controller = new AbortController();
      controllerRef.current = controller;
      setLoading(true);
      setError(null);
      setCompare(null);
      try {
        const response = await fetch(buildCompareApiPath(ids), {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!response.ok)
          throw new Error(`Compare request failed: ${response.status}`);
        const data: unknown = await response.json();
        if (requestId !== requestRef.current) return;
        if (!isComparePayload(data))
          throw new Error('Invalid compare response');
        if (
          data.courses.length !== ids.length ||
          data.courses.some((row, index) => row.courseId !== ids[index])
        ) {
          throw new Error('Invalid compare response');
        }
        compareCacheRef.current.set(cacheKey, data);
        setCompare(data);
        setLoading(false);
      } catch {
        if (controller.signal.aborted || requestId !== requestRef.current)
          return;
        setCompare(null);
        setLoading(false);
        setError('Unable to load comparison data. Try again.');
      }
    },
    [],
  );
  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (!preloaded) return;
    const ids = initialSelection ?? [anchorCourseId];
    syncUrl(ids, 'replace');
    onSelectionChangeRef.current?.(ids);
  }, [anchorCourseId, initialSelection, preloaded, syncUrl]);

  useEffect(() => {
    if (preloaded) return;
    let cancelled = false;
    const catalogController = new AbortController();
    catalogRequestRef.current = catalogController;
    if (!initializedRef.current) {
      initializedRef.current = true;
      pendingRawRef.current = readCourseCompareQuery(window.location.search);
    }

    async function loadInitial() {
      setInitialLoading(true);
      setLoading(true);
      setError(null);
      try {
        const parsedCatalog = await fetchCatalog(catalogController.signal);
        if (cancelled) return;

        catalogRef.current = parsedCatalog;
        const options = buildCompareCatalogOptions(parsedCatalog);
        setCatalog(options);
        setCatalogAvailable(true);

        const rawSelection = pendingRawRef.current;
        pendingRawRef.current = null;
        const parsed = parseCourseCompareSelection(
          rawSelection,
          parsedCatalog,
          anchorCourseId,
        );

        selectionRef.current = parsed.ids;
        setSelection(parsed.ids);
        setIssues(parsed.issues);
        onSelectionChangeRef.current?.(parsed.ids);
        if (openRef.current) {
          const currentRaw = readCourseCompareQuery(window.location.search);
          syncUrl(parsed.ids, currentRaw === null ? 'push' : 'replace');
        }
        await loadCompare(parsed.ids);
      } catch {
        if (cancelled || catalogController.signal.aborted) return;
        catalogRef.current = null;
        setCatalog([]);
        setCatalogAvailable(false);
        selectionRef.current = [anchorCourseId];
        setSelection([anchorCourseId]);
        setIssues([]);
        setCompare(null);
        setLoading(false);
      } finally {
        if (!cancelled) setInitialLoading(false);
      }
    }

    void loadInitial();
    return () => {
      cancelled = true;
      catalogController.abort();
      if (catalogRequestRef.current === catalogController) {
        catalogRequestRef.current = null;
      }
      controllerRef.current?.abort();
    };
  }, [anchorCourseId, fetchCatalog, loadCompare, preloaded, syncUrl]);

  useEffect(() => {
    if (preloaded) return;
    if (openRevision === handledOpenRevisionRef.current) return;
    handledOpenRevisionRef.current = openRevision;
    if (!openRef.current || !catalogRef.current) return;
    const currentRaw = readCourseCompareQuery(window.location.search);
    syncUrl(selectionRef.current, currentRaw === null ? 'push' : 'replace');
  }, [openRevision, preloaded, syncUrl]);

  useEffect(() => {
    if (preloaded) return;
    if (locationVersion === handledLocationVersionRef.current) return;
    handledLocationVersionRef.current = locationVersion;
    const raw = readCourseCompareQuery(window.location.search);
    if (raw === null) return;
    if (!catalogRef.current) {
      pendingRawRef.current = raw;
      return;
    }
    pendingRawRef.current = null;
    const parsed = parseCourseCompareSelection(
      raw,
      catalogRef.current,
      anchorCourseId,
    );
    selectionRef.current = parsed.ids;
    setSelection(parsed.ids);
    setIssues(parsed.issues);
    onSelectionChangeRef.current?.(parsed.ids);
    setPickerValue('');
    setPickerFilter('');
    setCopyStatus('idle');
    void loadCompare(parsed.ids);
  }, [anchorCourseId, loadCompare, locationVersion, preloaded]);

  const reloadCatalog = useCallback(async () => {
    catalogRequestRef.current?.abort();
    const controller = new AbortController();
    catalogRequestRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const parsedCatalog = await fetchCatalog(controller.signal);
      if (controller.signal.aborted) return;
      catalogRef.current = parsedCatalog;
      const options = buildCompareCatalogOptions(parsedCatalog);
      setCatalog(options);
      setCatalogAvailable(true);
      const rawSelection =
        pendingRawRef.current ??
        (selectionRef.current.length > 0
          ? selectionRef.current.join(',')
          : anchorCourseId);
      pendingRawRef.current = null;
      const parsed = parseCourseCompareSelection(
        rawSelection,
        parsedCatalog,
        anchorCourseId,
      );
      selectionRef.current = parsed.ids;
      setSelection(parsed.ids);
      setIssues(parsed.issues);
      onSelectionChangeRef.current?.(parsed.ids);
      if (openRef.current) {
        const currentRaw = readCourseCompareQuery(window.location.search);
        syncUrl(parsed.ids, currentRaw === null ? 'push' : 'replace');
      }
      await loadCompare(parsed.ids, { bypassCache: true });
    } catch {
      if (controller.signal.aborted) return;
      catalogRef.current = null;
      setCatalog([]);
      setCatalogAvailable(false);
      setCompare(null);
      setLoading(false);
      setError(null);
    }
  }, [anchorCourseId, fetchCatalog, loadCompare, syncUrl]);

  const handleRetry = useCallback(() => {
    const anchorMissing =
      catalogAvailable &&
      !catalog.some((course) => course.courseId === anchorCourseId);
    if (!preloaded && (!catalogAvailable || anchorMissing)) {
      void reloadCatalog();
      return;
    }
    void loadCompare(selectionRef.current, { bypassCache: true });
  }, [
    anchorCourseId,
    catalog,
    catalogAvailable,
    loadCompare,
    preloaded,
    reloadCatalog,
  ]);
  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;
    if (pending.courseId) {
      const target = removeButtonRefs.current.get(pending.courseId);
      if (target) {
        pendingFocusRef.current = null;
        target.focus();
        return;
      }
      if (loading) return;
    }
    pendingFocusRef.current = null;
    focusAddControl();
  }, [compare, error, focusAddControl, loading, selection]);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
      catalogRequestRef.current?.abort();
    },
    [],
  );

  const applySelection = useCallback(
    (next: string[]) => {
      selectionRef.current = next;
      setSelection(next);
      setIssues([]);
      setPickerValue('');
      setPickerFilter('');
      setCopyStatus('idle');
      syncUrl(next, 'push');
      onSelectionChangeRef.current?.(next);
      void loadCompare(next);
    },
    [loadCompare, syncUrl],
  );

  const addCourse = useCallback(
    (courseId: string) => {
      if (
        !courseId ||
        courseId === anchorCourseId ||
        selection.includes(courseId) ||
        selection.length >= COMPARE_MAX_COURSES ||
        !catalog.some((course) => course.courseId === courseId)
      ) {
        return;
      }
      pendingFocusRef.current = { courseId };
      applySelection([...selection, courseId]);
    },
    [anchorCourseId, applySelection, catalog, selection],
  );

  const removeCourse = useCallback(
    (courseId: string) => {
      if (courseId === anchorCourseId) return;
      const index = selection.indexOf(courseId);
      if (index < 0) return;
      const next = selection.filter((id) => id !== courseId);
      pendingFocusRef.current = {
        courseId: next[Math.min(index, next.length - 1)] ?? null,
      };
      const canReuseRows =
        compare !== null &&
        !loading &&
        compare.courses.length === selection.length &&
        compare.courses.every(
          (row, index) => row.courseId === selection[index],
        );

      if (canReuseRows && compare) {
        const rows = next
          .map((id) => compare.courses.find((row) => row.courseId === id))
          .filter((row): row is CompareCourseRow => Boolean(row));
        selectionRef.current = next;
        setSelection(next);
        setIssues([]);
        setCopyStatus('idle');
        syncUrl(next, 'push');
        onSelectionChangeRef.current?.(next);
        const trimmed =
          rows.length === 0 ? null : { ...compare, courses: rows };
        if (trimmed) compareCacheRef.current.set(next.join(','), trimmed);
        setCompare(trimmed);
        setError(null);
        setLoading(false);
        return;
      }

      applySelection(next);
    },
    [anchorCourseId, applySelection, compare, loading, selection, syncUrl],
  );

  const availableOptions = useMemo(
    () => catalog.filter((course) => !selection.includes(course.courseId)),
    [catalog, selection],
  );
  const normalizedFilter = pickerFilter.trim().toLowerCase();
  const pickerOptions = useMemo(() => {
    if (!normalizedFilter) return availableOptions;
    return availableOptions.filter(
      (course) =>
        course.courseId.toLowerCase().includes(normalizedFilter) ||
        course.name.toLowerCase().includes(normalizedFilter),
    );
  }, [availableOptions, normalizedFilter]);
  const effectivePickerValue = pickerOptions.some(
    (course) => course.courseId === pickerValue,
  )
    ? pickerValue
    : (pickerOptions[0]?.courseId ?? '');
  const atMax = selection.length >= COMPARE_MAX_COURSES;
  const anchorCatalogMissing =
    catalogAvailable &&
    !catalog.some((course) => course.courseId === anchorCourseId);
  const anchorFactsAvailable =
    compare?.courses.some((row) => row.courseId === anchorCourseId) ?? false;
  const showAnchorUnavailable =
    anchorCatalogMissing && !loading && !anchorFactsAvailable;
  const canChooseCourses =
    catalogAvailable && !atMax && availableOptions.length > 0;
  const pickerMatches = pickerOptions.length > 0;
  const hasNoOtherCourses =
    catalogAvailable && !atMax && availableOptions.length === 0;

  const sharePath = buildCourseComparePath(anchorCourseId, selection);
  const shareUrl = origin ? `${origin}${sharePath}` : sharePath;

  const handleCopy = async () => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  };

  return (
    <section
      className={`${tools.scope} ${styles.page} ${styles.inline}`}
      aria-labelledby='compare-courses-title'
      data-course-compare-panel
    >
      <header className={styles.masthead}>
        <div className={styles.mastheadText}>
          <h2
            className={styles.title}
            id='compare-courses-title'
            ref={panelHeadingRef}
            tabIndex={-1}
          >
            Compare courses
          </h2>
          <p className={styles.subtitle}>
            Start with {anchorCourseId}. Add up to two other public courses side
            by side without signing in.
          </p>
        </div>
        <button
          type='button'
          className={`${styles.button} ${styles.closeButton}`}
          aria-label='Close comparison'
          onClick={onClose}
        >
          <IconX size={16} aria-hidden />
          Close
        </button>
      </header>

      <div className={styles.stack}>
        {initialLoading ? (
          <div
            className={styles.alert}
            role='status'
            aria-live='polite'
            data-compare-loading
          >
            <span>Loading comparison…</span>
          </div>
        ) : (
          <>
            {!catalogAvailable && (
              <div
                className={`${styles.alert} ${styles.error}`}
                role='alert'
                data-compare-catalog-unavailable
              >
                <IconAlertCircle size={18} aria-hidden />
                <div>
                  <strong>Course catalog unavailable</strong>
                  <span>
                    Course data cannot be loaded right now. Try again after the
                    public catalog is available.
                  </span>
                  <div className={styles.inlineActions}>
                    <button
                      type='button'
                      className={`${styles.button} ${styles.primary}`}
                      onClick={() => void handleRetry()}
                    >
                      <IconRefresh size={16} aria-hidden />
                      Retry catalog
                    </button>
                  </div>
                </div>
              </div>
            )}

            {showAnchorUnavailable && (
              <div
                className={`${styles.alert} ${styles.error}`}
                role='status'
                data-compare-anchor-unavailable
              >
                <IconAlertCircle size={18} aria-hidden />
                <div>
                  <strong>Current course details unavailable</strong>
                  <span>
                    {anchorCourseId} stays pinned first, but the public catalog
                    did not include it. Ordered selection is kept; retry the
                    catalog before relying on incomplete details.
                  </span>
                  <div className={styles.inlineActions}>
                    <button
                      type='button'
                      className={`${styles.button} ${styles.primary}`}
                      onClick={() => void handleRetry()}
                    >
                      <IconRefresh size={16} aria-hidden />
                      Retry catalog
                    </button>
                  </div>
                </div>
              </div>
            )}

            {issues.length > 0 && (
              <div className={styles.alert} role='status' data-compare-issues>
                <IconAlertCircle size={18} aria-hidden />
                <div>
                  <strong>Some course IDs were ignored</strong>
                  <ul>
                    {issues.map((issue, index) => (
                      <li key={`${issue.kind}-${issue.token}-${index}`}>
                        {issue.message}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {catalogAvailable && atMax && (
              <p
                className={styles.selectionNotice}
                data-compare-max
                data-compare-state
                ref={selectionNoticeRef}
                tabIndex={-1}
              >
                {availableOptions.length > 0
                  ? `Comparing the maximum of ${selection.length} courses. Remove one to add another.`
                  : `Comparing all ${selection.length} public courses. Remove one to change the selection.`}
              </p>
            )}

            {canChooseCourses && (
              <section
                className={styles.panel}
                aria-labelledby='choose-courses-title'
              >
                <div className={styles.panelHeader}>
                  <div>
                    <h2
                      className={styles.sectionTitle}
                      id='choose-courses-title'
                      ref={chooseHeadingRef}
                      tabIndex={-1}
                    >
                      Choose another course
                    </h2>
                  </div>
                </div>

                <div className={styles.controls}>
                  <label className={styles.field}>
                    <span>Find a course</span>
                    <input
                      type='search'
                      ref={filterInputRef}
                      aria-label='Find a course by name or code'
                      placeholder='Course code or name…'
                      value={pickerFilter}
                      onChange={(event) =>
                        setPickerFilter(event.currentTarget.value)
                      }
                      autoComplete='off'
                      spellCheck={false}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Matching course</span>
                    <select
                      aria-label='Add a course'
                      ref={coursePickerRef}
                      value={effectivePickerValue}
                      disabled={!pickerMatches}
                      onChange={(event) =>
                        setPickerValue(event.currentTarget.value)
                      }
                    >
                      {pickerOptions.map((course) => (
                        <option key={course.courseId} value={course.courseId}>
                          {course.courseId} · {course.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type='button'
                    className={`${styles.button} ${styles.primary}`}
                    ref={addButtonRef}
                    disabled={!effectivePickerValue}
                    onClick={() => addCourse(effectivePickerValue)}
                  >
                    <IconListCheck size={18} aria-hidden />
                    Add to compare
                  </button>
                </div>

                {!pickerMatches && normalizedFilter !== '' && (
                  <p className={styles.muted} data-compare-no-matches>
                    No matching public courses. Try a different course code or
                    name.
                  </p>
                )}

                {selection.length === 1 && availableOptions.length > 0 && (
                  <p className={styles.muted} data-compare-hint>
                    Add one more course to compare.
                  </p>
                )}
              </section>
            )}

            {hasNoOtherCourses && (
              <section
                className={styles.panel}
                aria-labelledby='choose-courses-title'
              >
                <h2
                  className={styles.sectionTitle}
                  id='choose-courses-title'
                  ref={chooseHeadingRef}
                  tabIndex={-1}
                >
                  Choose courses
                </h2>
                <p className={styles.muted} data-compare-empty>
                  No other public courses are available to compare.
                </p>
              </section>
            )}

            {error && (
              <div
                className={`${styles.alert} ${styles.error}`}
                role='alert'
                data-compare-error
              >
                <IconAlertCircle size={18} aria-hidden />
                <div>
                  <strong>Comparison unavailable</strong>
                  <span>{error}</span>
                  <div className={styles.inlineActions}>
                    <button
                      type='button'
                      className={`${styles.button} ${styles.primary}`}
                      onClick={() => void handleRetry()}
                    >
                      <IconRefresh size={16} aria-hidden />
                      Retry
                    </button>
                  </div>
                </div>
              </div>
            )}

            {loading && (
              <div
                className={styles.alert}
                role='status'
                aria-live='polite'
                data-compare-loading
              >
                <span>Loading comparison…</span>
              </div>
            )}

            {!loading && !error && compare && selection.length > 0 && (
              <>
                <div
                  className={styles.grid}
                  data-compare-grid
                  data-compare-count={compare.courses.length}
                >
                  {compare.courses.map((row) => (
                    <CompareCourseCard
                      key={row.courseId}
                      row={row}
                      statsAvailable={compare.statsAvailable}
                      reviewDataAvailable={compare.reviewDataAvailable}
                      schedule={compare.schedule}
                      isAnchor={row.courseId === anchorCourseId}
                      isSaved={
                        bookmarks.hydrated &&
                        bookmarks.ids.includes(row.courseId)
                      }
                      onToggleSaved={() => bookmarks.toggle(row.courseId)}
                      onRemove={() => removeCourse(row.courseId)}
                      removeButtonRef={(element) => {
                        if (element) {
                          removeButtonRefs.current.set(row.courseId, element);
                        } else {
                          removeButtonRefs.current.delete(row.courseId);
                        }
                      }}
                    />
                  ))}
                </div>
                <WorkloadSummary compare={compare} />
              </>
            )}

            {catalogAvailable && selection.length > 0 && (
              <section
                className={styles.panel}
                aria-labelledby='share-comparison-title'
                data-compare-share
              >
                <h2 className={styles.sectionTitle} id='share-comparison-title'>
                  Share this comparison
                </h2>
                <p className={styles.muted}>
                  This link opens this comparison on the course page. It
                  contains only the public course IDs in this order. It never
                  includes review text, your saved shortlist, or account
                  information.
                </p>
                <div className={styles.shareControls}>
                  <label className={styles.field}>
                    <span>Share link</span>
                    <input
                      readOnly
                      aria-label='Share link'
                      value={shareUrl}
                      onFocus={(event) => event.currentTarget.select()}
                      data-compare-share-link
                    />
                  </label>
                  <button
                    type='button'
                    className={`${styles.button} ${styles.primary}`}
                    onClick={() => void handleCopy()}
                  >
                    <IconCopy size={16} aria-hidden />
                    Copy link
                  </button>
                </div>
                <p
                  className={
                    copyStatus === 'failed'
                      ? `${styles.copyStatus} ${styles.copyError}`
                      : styles.copyStatus
                  }
                  role='status'
                  aria-live='polite'
                >
                  {copyStatus === 'copied'
                    ? 'Link copied.'
                    : copyStatus === 'failed'
                      ? 'Copy failed. Select the link and copy it manually.'
                      : ''}
                </p>
              </section>
            )}

            <SavedShortlist
              catalog={catalog}
              savedIds={bookmarks.ids}
              selection={selection}
              hydrated={bookmarks.hydrated}
              storageAvailable={bookmarks.storageAvailable}
              onAddToCompare={addCourse}
              onRemoveSaved={bookmarks.remove}
              onFocusAddControl={focusAddControl}
            />
          </>
        )}
      </div>
    </section>
  );
}
