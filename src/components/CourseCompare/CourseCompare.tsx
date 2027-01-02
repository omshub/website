'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IconCopy, IconListCheck, IconX } from '@tabler/icons-react';
import { studentTools as tools } from '@/components/studentTools';
import {
  COMPARE_MAX_COURSES,
  buildCompareApiPath,
  buildCourseComparePath,
  type CompareSelectionIssue,
} from '@/lib/compareSelection';
import {
  getCompareWorkloadTotal,
  isComparePayload,
  type CompareCourseOption,
  type CompareCourseRow,
  type ComparePayload,
} from '@/lib/courseCompare';
import { useCourseBookmarks } from '@/lib/useCourseBookmarks';
import { isActiveCourseRoute } from '@/lib/courseRoute';
import {
  buildPublicComparePayload,
  loadPublicCompareSources,
  type PublicCompareSources,
} from '@/lib/comparePublicData';
import CompareCourseCard from './CompareCourseCard';
import SavedShortlist from './SavedShortlist';
import {
  CompareAction,
  CompareNote,
  CompareNotice,
  ComparePanel,
} from './CompareControls';

const fieldLabel =
  'grid min-w-0 gap-1 text-[0.875rem] font-semibold text-st-ink';
const fieldControl =
  'min-h-11 w-full min-w-0 max-w-full rounded-md border border-solid border-st-edge bg-st-surface px-3 py-2 text-[1rem] leading-[inherit] font-medium text-st-ink [font-family:inherit]';

function CompareLoading() {
  return (
    <div
      className='rounded-sm border-0 border-l-4 border-solid border-st-gold bg-st-subtle px-4 py-3 text-[0.875rem] leading-normal text-st-ink'
      role='status'
      aria-live='polite'
      data-compare-loading
    >
      Loading comparison…
    </div>
  );
}

interface CourseCompareProps {
  anchorCourseId: string;
  onClose: () => void;
  open?: boolean;
  locationVersion?: number;
  catalog: CompareCourseOption[];
  catalogAvailable?: boolean;
  catalogLoading?: boolean;
  catalogRevision?: number;
  selection: string[];
  issues?: CompareSelectionIssue[];
  onSelectionChange: (ids: string[]) => void;
  onRetryCatalog?: () => void;
  /** Optional preloaded payload for focused component tests. */
  initialCompare?: ComparePayload | null;
}

function WorkloadSummary({ compare }: { compare: ComparePayload }) {
  const total = getCompareWorkloadTotal(compare.courses);
  const value = !compare.statsAvailable
    ? 'Unavailable'
    : total.sum === null
      ? 'Not reported'
      : `${total.sum.toFixed(1)} h/wk`;

  return (
    <ComparePanel
      titleId='workload-total-title'
      title='Known workload total'
      data-compare-workload-total
      aside={
        <span
          className='inline-flex items-center rounded-md border border-solid border-st-line bg-st-subtle px-[0.65rem] py-[0.3rem] text-lg leading-tight font-bold whitespace-nowrap text-st-ink tabular-nums'
          data-workload-total
        >
          {value}
        </span>
      }
    >
      {!compare.statsAvailable ? (
        <CompareNote>Workload averages are unavailable right now.</CompareNote>
      ) : total.sum === null ? (
        <CompareNote>
          None of the compared courses reports an average workload.
        </CompareNote>
      ) : (
        <CompareNote>
          Sum of the reported average workloads for {total.knownCount} of{' '}
          {total.totalCount} compared course
          {total.totalCount === 1 ? '' : 's'}. Courses without a reported
          average are not counted.
        </CompareNote>
      )}
      <CompareNote>
        This total is not a prediction of your weekly load. Comparing courses
        does not guarantee they can be paired or offered together in the same
        term; check the official schedule before planning your term.
      </CompareNote>
    </ComparePanel>
  );
}

export default function CourseCompare({
  anchorCourseId,
  onClose,
  open = true,
  locationVersion = 0,
  catalog,
  catalogAvailable = true,
  catalogLoading = false,
  catalogRevision = 0,
  selection,
  issues = [],
  onSelectionChange,
  onRetryCatalog,
  initialCompare,
}: CourseCompareProps) {
  const hasInitialCompare = initialCompare !== undefined;
  const selectionKey = selection.join(',');
  const [compare, setCompare] = useState<ComparePayload | null>(
    initialCompare ?? null,
  );
  const [loading, setLoading] = useState(!hasInitialCompare);
  const [error, setError] = useState<string | null>(null);
  const [pickerValue, setPickerValue] = useState('');
  const [pickerFilter, setPickerFilter] = useState('');
  const [origin, setOrigin] = useState('');
  const [copyResult, setCopyResult] = useState<{
    status: 'copied' | 'failed';
    shareUrl: string;
  } | null>(null);

  const requestRef = useRef(0);
  const copyAttemptRef = useRef(0);
  const shareUrlRef = useRef('');
  const activeRequestRef = useRef<{
    key: string;
    id: number;
    controller: AbortController;
  } | null>(null);
  const browserSourcesRef = useRef<PublicCompareSources | null>(null);
  const browserSourcesPromiseRef = useRef<Promise<PublicCompareSources> | null>(
    null,
  );
  const browserSourcesControllerRef = useRef<AbortController | null>(null);
  const compareCacheRef = useRef(new Map<string, ComparePayload>());
  const initialCompareSeededRef = useRef(false);
  const removeButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const coursePickerRef = useRef<HTMLSelectElement>(null);
  const filterInputRef = useRef<HTMLInputElement>(null);
  const chooseHeadingRef = useRef<HTMLHeadingElement>(null);
  const selectionNoticeRef = useRef<HTMLParagraphElement>(null);
  const panelHeadingRef = useRef<HTMLHeadingElement>(null);
  const pendingFocusRef = useRef<{ courseId: string | null } | null>(null);
  const onSelectionChangeRef = useRef(onSelectionChange);
  const lastLocationVersionRef = useRef(locationVersion);
  const bookmarks = useCourseBookmarks();

  if (initialCompare && !initialCompareSeededRef.current) {
    initialCompareSeededRef.current = true;
    compareCacheRef.current.set(selectionKey, initialCompare);
  }

  useEffect(() => {
    onSelectionChangeRef.current = onSelectionChange;
  }, [onSelectionChange]);

  const clearCopyFeedback = useCallback(() => {
    copyAttemptRef.current += 1;
    setCopyResult(null);
  }, []);

  const focusAddControl = useCallback(() => {
    if (!isActiveCourseRoute(anchorCourseId)) return;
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
  }, [anchorCourseId]);

  const startCompareRequest = useCallback(
    (ids: string[], options?: { bypassCache?: boolean }) => {
      const key = ids.join(',');
      if (!options?.bypassCache) {
        const cached = compareCacheRef.current.get(key);
        if (cached) {
          if (activeRequestRef.current) {
            activeRequestRef.current.controller.abort();
            activeRequestRef.current = null;
          }
          requestRef.current += 1;
          setCompare(cached);
          setLoading(false);
          setError(null);
          return;
        }
      }

      if (activeRequestRef.current) {
        activeRequestRef.current.controller.abort();
        activeRequestRef.current = null;
      }
      if (ids.length === 0) {
        requestRef.current += 1;
        setCompare(null);
        setLoading(false);
        setError(null);
        return;
      }

      if (process.env.browserCourseData === 'true') {
        if (options?.bypassCache) {
          compareCacheRef.current.delete(key);
          browserSourcesControllerRef.current?.abort();
          browserSourcesControllerRef.current = null;
          browserSourcesPromiseRef.current = null;
          browserSourcesRef.current = null;
        }
        let sourcePromise: Promise<PublicCompareSources> | null =
          browserSourcesRef.current
            ? Promise.resolve(browserSourcesRef.current)
            : browserSourcesPromiseRef.current;
        if (!sourcePromise) {
          const sourceController = new AbortController();
          browserSourcesControllerRef.current = sourceController;
          sourcePromise = loadPublicCompareSources(sourceController.signal);
          const pendingSources = sourcePromise;
          browserSourcesPromiseRef.current = pendingSources;
          pendingSources.then(
            (sources) => {
              if (browserSourcesPromiseRef.current === pendingSources) {
                browserSourcesRef.current = sources;
                browserSourcesPromiseRef.current = null;
                browserSourcesControllerRef.current = null;
              }
            },
            () => {
              if (browserSourcesPromiseRef.current === pendingSources) {
                browserSourcesPromiseRef.current = null;
                browserSourcesControllerRef.current = null;
              }
            },
          );
        }
        const controller = new AbortController();
        const requestId = ++requestRef.current;
        activeRequestRef.current = { key, id: requestId, controller };
        setLoading(true);
        setError(null);
        setCompare(null);
        void (async () => {
          try {
            const sources = await sourcePromise;
            if (controller.signal.aborted || requestId !== requestRef.current) {
              return;
            }
            if (activeRequestRef.current?.id === requestId) {
              activeRequestRef.current = null;
            }
            if (!isActiveCourseRoute(anchorCourseId)) return;
            const data = buildPublicComparePayload(ids, sources);
            if (!isComparePayload(data)) {
              throw new Error('Invalid compare response');
            }
            if (
              data.courses.length !== ids.length ||
              data.courses.some((row, index) => row.courseId !== ids[index])
            ) {
              throw new Error('Invalid compare response');
            }
            compareCacheRef.current.set(key, data);
            setCompare(data);
            setLoading(false);
          } catch {
            if (controller.signal.aborted || requestId !== requestRef.current) {
              return;
            }
            if (activeRequestRef.current?.id === requestId) {
              activeRequestRef.current = null;
            }
            if (!isActiveCourseRoute(anchorCourseId)) return;
            setCompare(null);
            setLoading(false);
            setError('Unable to load comparison data. Try again.');
          }
        })();
        return;
      }

      const controller = new AbortController();
      const requestId = ++requestRef.current;
      activeRequestRef.current = { key, id: requestId, controller };
      setLoading(true);
      setError(null);
      setCompare(null);
      void (async () => {
        try {
          const response = await fetch(buildCompareApiPath(ids), {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          });
          if (!response.ok) {
            throw new Error(`Compare request failed: ${response.status}`);
          }
          const data: unknown = await response.json();
          if (controller.signal.aborted || requestId !== requestRef.current) {
            return;
          }
          if (activeRequestRef.current?.id === requestId) {
            activeRequestRef.current = null;
          }
          if (!isActiveCourseRoute(anchorCourseId)) return;
          if (!isComparePayload(data)) {
            throw new Error('Invalid compare response');
          }
          if (
            data.courses.length !== ids.length ||
            data.courses.some((row, index) => row.courseId !== ids[index])
          ) {
            throw new Error('Invalid compare response');
          }
          compareCacheRef.current.set(key, data);
          setCompare(data);
          setLoading(false);
        } catch {
          if (controller.signal.aborted || requestId !== requestRef.current) {
            return;
          }
          if (activeRequestRef.current?.id === requestId) {
            activeRequestRef.current = null;
          }
          if (!isActiveCourseRoute(anchorCourseId)) return;
          setCompare(null);
          setLoading(false);
          setError('Unable to load comparison data. Try again.');
        }
      })();
    },
    [anchorCourseId],
  );

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (!isActiveCourseRoute(anchorCourseId)) {
      activeRequestRef.current?.controller.abort();
      activeRequestRef.current = null;
      browserSourcesControllerRef.current?.abort();
      browserSourcesControllerRef.current = null;
      browserSourcesPromiseRef.current = null;
      browserSourcesRef.current = null;
      return;
    }
    const key = selectionKey;
    if (activeRequestRef.current && activeRequestRef.current.key !== key) {
      activeRequestRef.current.controller.abort();
      activeRequestRef.current = null;
    }
    if (!open) return;
    if (!catalogAvailable) {
      if (!catalogLoading) {
        setLoading(false);
        setCompare(null);
      }
      return;
    }
    if (!key) return;
    const cached = compareCacheRef.current.get(key);
    if (cached) {
      requestRef.current += 1;
      setCompare(cached);
      setLoading(false);
      setError(null);
      return;
    }
    if (activeRequestRef.current?.key === key) return;
    startCompareRequest(key.split(','));
  }, [
    anchorCourseId,
    catalogAvailable,
    catalogLoading,
    catalogRevision,
    locationVersion,
    open,
    selectionKey,
    startCompareRequest,
  ]);

  const handleRetry = useCallback(() => {
    if (!catalogAvailable) {
      onRetryCatalog?.();
      return;
    }
    startCompareRequest(selection, { bypassCache: true });
  }, [catalogAvailable, onRetryCatalog, selection, startCompareRequest]);

  useEffect(() => {
    if (locationVersion === lastLocationVersionRef.current) return;
    lastLocationVersionRef.current = locationVersion;
    pendingFocusRef.current = null;
  }, [locationVersion]);

  useEffect(() => {
    if (!isActiveCourseRoute(anchorCourseId)) {
      pendingFocusRef.current = null;
      return;
    }
    const pending = pendingFocusRef.current;
    if (!pending) return;
    if (pending.courseId) {
      const target = removeButtonRefs.current.get(pending.courseId);
      if (target) {
        pendingFocusRef.current = null;
        target.focus();
        return;
      }
      const compareMatchesSelection =
        compare !== null &&
        compare.courses.length === selection.length &&
        compare.courses.every(
          (row, index) => row.courseId === selection[index],
        );
      if (loading || !compareMatchesSelection) return;
    }
    pendingFocusRef.current = null;
    focusAddControl();
  }, [anchorCourseId, compare, error, focusAddControl, loading, selection]);

  const applySelection = useCallback(
    (next: string[]) => {
      setPickerValue('');
      setPickerFilter('');
      clearCopyFeedback();
      onSelectionChangeRef.current(next);
    },
    [clearCopyFeedback],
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
        setPickerValue('');
        setPickerFilter('');
        clearCopyFeedback();
        const trimmed =
          rows.length === 0 ? null : { ...compare, courses: rows };
        if (trimmed) compareCacheRef.current.set(next.join(','), trimmed);
        setCompare(trimmed);
        setError(null);
        setLoading(false);
        onSelectionChangeRef.current(next);
        return;
      }

      applySelection(next);
    },
    [
      anchorCourseId,
      applySelection,
      clearCopyFeedback,
      compare,
      loading,
      selection,
    ],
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
  shareUrlRef.current = shareUrl;
  const copyStatus =
    copyResult && copyResult.shareUrl === shareUrl ? copyResult.status : 'idle';

  useEffect(() => {
    clearCopyFeedback();
  }, [clearCopyFeedback, shareUrl]);

  useEffect(
    () => () => {
      copyAttemptRef.current += 1;
      activeRequestRef.current?.controller.abort();
      activeRequestRef.current = null;
      browserSourcesControllerRef.current?.abort();
      browserSourcesControllerRef.current = null;
      browserSourcesPromiseRef.current = null;
      browserSourcesRef.current = null;
    },
    [],
  );

  const handleCopy = async () => {
    const targetShareUrl = shareUrl;
    const attemptId = ++copyAttemptRef.current;
    setCopyResult(null);
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(targetShareUrl);
      if (attemptId !== copyAttemptRef.current) return;
      if (targetShareUrl !== shareUrlRef.current) return;
      setCopyResult({ status: 'copied', shareUrl: targetShareUrl });
    } catch {
      if (attemptId !== copyAttemptRef.current) return;
      if (targetShareUrl !== shareUrlRef.current) return;
      setCopyResult({ status: 'failed', shareUrl: targetShareUrl });
    }
  };

  return (
    <section
      className={`${tools.scope} mb-6 box-border rounded-xl border border-solid border-st-line p-[clamp(0.875rem,3vw,1.5rem)] wrap-anywhere [&_svg]:flex-none motion-reduce:**:scroll-auto motion-reduce:**:animate-none motion-reduce:**:transition-none`}
      aria-labelledby='compare-courses-title'
      data-course-compare-panel
    >
      <header className='mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-3 border-0 border-b border-solid border-st-line pb-3'>
        <div className='min-w-0 flex-[1_1_14rem]'>
          <h2
            className='m-0 font-st-serif text-[clamp(1.5rem,1.3rem+0.8vw,2rem)] leading-[1.15] font-normal tracking-[-0.02em] text-balance text-st-ink'
            id='compare-courses-title'
            ref={panelHeadingRef}
            tabIndex={-1}
          >
            Compare courses
          </h2>
          <p className='m-0 mt-[0.35rem] max-w-[66ch] text-[0.9375rem] leading-normal text-pretty text-st-muted'>
            Start with {anchorCourseId}. Add up to two other public courses side
            by side without signing in.
          </p>
        </div>
        <CompareAction
          variant='secondary'
          aria-label='Close comparison'
          onClick={onClose}
        >
          <IconX size={16} aria-hidden />
          Close
        </CompareAction>
      </header>

      <div className='grid gap-4'>
        {catalogLoading ? (
          <CompareLoading />
        ) : (
          <>
            {!catalogAvailable && (
              <CompareNotice
                role='alert'
                title='Course catalog unavailable'
                retry={{
                  label: 'Retry catalog',
                  onClick: () => onRetryCatalog?.(),
                }}
                data-compare-catalog-unavailable
              >
                Course data cannot be loaded right now. Try again after the
                public catalog is available.
              </CompareNotice>
            )}

            {showAnchorUnavailable && (
              <CompareNotice
                title='Current course details unavailable'
                retry={{
                  label: 'Retry catalog',
                  onClick: () => onRetryCatalog?.(),
                }}
                data-compare-anchor-unavailable
              >
                {anchorCourseId} stays pinned first, but the public catalog did
                not include it. Ordered selection is kept; retry the catalog
                before relying on incomplete details.
              </CompareNotice>
            )}

            {issues.length > 0 && (
              <CompareNotice
                warning
                title='Some course IDs were ignored'
                data-compare-issues
              >
                <ul className='m-0 grid list-none gap-1 p-0'>
                  {issues.map((issue, index) => (
                    <li key={`${issue.kind}-${issue.token}-${index}`}>
                      {issue.message}
                    </li>
                  ))}
                </ul>
              </CompareNotice>
            )}

            {catalogAvailable && atMax && (
              <p
                className='m-0 rounded-md border border-l-4 border-solid border-st-line border-l-st-gold bg-st-subtle px-[0.9rem] py-[0.65rem] text-[0.875rem] leading-[1.45] text-pretty text-st-ink'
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
              <ComparePanel
                titleId='choose-courses-title'
                title='Choose another course'
                headingRef={chooseHeadingRef}
              >
                <div className='mt-4 grid gap-3 min-[38rem]:grid-cols-[repeat(2,minmax(0,1fr))_auto] min-[38rem]:items-end'>
                  <label className={fieldLabel}>
                    <span>Find a course</span>
                    <input
                      className={fieldControl}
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
                  <label className={fieldLabel}>
                    <span>Matching course</span>
                    <select
                      className={`${fieldControl} cursor-pointer touch-manipulation`}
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
                  <CompareAction
                    ref={addButtonRef}
                    disabled={!effectivePickerValue}
                    onClick={() => addCourse(effectivePickerValue)}
                  >
                    <IconListCheck size={18} aria-hidden />
                    Add to compare
                  </CompareAction>
                </div>

                {!pickerMatches && normalizedFilter !== '' && (
                  <CompareNote data-compare-no-matches>
                    No matching public courses. Try a different course code or
                    name.
                  </CompareNote>
                )}

                {selection.length === 1 && availableOptions.length > 0 && (
                  <CompareNote data-compare-hint>
                    Add one more course to compare.
                  </CompareNote>
                )}
              </ComparePanel>
            )}

            {hasNoOtherCourses && (
              <ComparePanel
                titleId='choose-courses-title'
                title='Choose courses'
                headingRef={chooseHeadingRef}
              >
                <CompareNote data-compare-empty>
                  No other public courses are available to compare.
                </CompareNote>
              </ComparePanel>
            )}

            {error && (
              <CompareNotice
                role='alert'
                title='Comparison unavailable'
                retry={{ label: 'Retry', onClick: () => void handleRetry() }}
                data-compare-error
              >
                {error}
              </CompareNotice>
            )}

            {loading && <CompareLoading />}

            {!loading && !error && compare && selection.length > 0 && (
              <>
                <div
                  className='grid grid-cols-1 gap-4 md:data-[compare-count=2]:grid-cols-2 md:data-[compare-count=2]:gap-y-0 min-[56rem]:data-[compare-count=3]:grid-cols-3 min-[56rem]:data-[compare-count=3]:gap-y-0'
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
              <ComparePanel
                titleId='share-comparison-title'
                title='Share this comparison'
                data-compare-share
              >
                <CompareNote>
                  This link opens this comparison on the course page. It
                  contains only the public course IDs in this order. It never
                  includes review text, your saved shortlist, or account
                  information.
                </CompareNote>
                <div className='mt-3 grid gap-2 min-[38rem]:grid-cols-[minmax(0,1fr)_auto] min-[38rem]:items-end'>
                  <label className={fieldLabel}>
                    <span>Share link</span>
                    <input
                      className={`${fieldControl} read-only:bg-st-canvas`}
                      readOnly
                      aria-label='Share link'
                      value={shareUrl}
                      onFocus={(event) => event.currentTarget.select()}
                      data-compare-share-link
                    />
                  </label>
                  <CompareAction onClick={() => void handleCopy()}>
                    <IconCopy size={16} aria-hidden />
                    Copy link
                  </CompareAction>
                </div>
                <p
                  className={`m-0 mt-2 min-h-5 text-[0.875rem] min-[38rem]:mt-0 ${
                    copyStatus === 'failed'
                      ? 'text-(--stat-color-red)'
                      : 'text-st-muted'
                  }`}
                  role='status'
                  aria-live='polite'
                >
                  {copyStatus === 'copied'
                    ? 'Link copied.'
                    : copyStatus === 'failed'
                      ? 'Copy failed. Select the link and copy it manually.'
                      : ''}
                </p>
              </ComparePanel>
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
