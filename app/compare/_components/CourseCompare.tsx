'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAlertCircle,
  IconCopy,
  IconListCheck,
  IconRefresh,
} from '@tabler/icons-react';
import tools from '@/components/StudentTools.module.css';
import {
  COMPARE_MAX_COURSES,
  buildCompareApiPath,
  buildComparePath,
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
import CompareCourseCard from './CompareCourseCard';
import SavedShortlist from './SavedShortlist';
import styles from '../compare.module.css';

interface CourseCompareProps {
  catalog: CompareCourseOption[];
  initialSelection: string[];
  initialCompare: ComparePayload | null;
  initialIssues: CompareSelectionIssue[];
  catalogAvailable: boolean;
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
        <h2 className={tools.sectionTitle} id='workload-total-title'>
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
  catalog,
  initialSelection,
  initialCompare,
  initialIssues,
  catalogAvailable,
}: CourseCompareProps) {
  const [selection, setSelection] = useState<string[]>(initialSelection);
  const [compare, setCompare] = useState<ComparePayload | null>(initialCompare);
  const [issues, setIssues] = useState<CompareSelectionIssue[]>(initialIssues);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerValue, setPickerValue] = useState('');
  const [origin, setOrigin] = useState('');
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>(
    'idle',
  );

  const requestRef = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const removeButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const coursePickerRef = useRef<HTMLSelectElement>(null);
  const chooseHeadingRef = useRef<HTMLHeadingElement>(null);
  const selectionNoticeRef = useRef<HTMLParagraphElement>(null);
  const pageHeadingRef = useRef<HTMLHeadingElement>(null);
  const pendingFocusRef = useRef<{ courseId: string | null } | null>(null);
  const bookmarks = useCourseBookmarks();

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
    const fallback =
      selectionNoticeRef.current ??
      chooseHeadingRef.current ??
      pageHeadingRef.current;
    fallback?.focus();
  }, []);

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

  useEffect(() => {
    setOrigin(window.location.origin);
    const canonical = buildComparePath(initialSelection);
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== canonical) {
      window.history.replaceState(null, '', canonical);
    }
  }, [initialSelection]);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
    },
    [],
  );

  const loadCompare = useCallback(async (ids: string[]) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const requestId = ++requestRef.current;

    if (ids.length === 0) {
      setCompare(null);
      setLoading(false);
      setError(null);
      return;
    }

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
      if (!isComparePayload(data)) throw new Error('Invalid compare response');
      setCompare(data);
      setLoading(false);
    } catch {
      if (controller.signal.aborted || requestId !== requestRef.current) return;
      setCompare(null);
      setLoading(false);
      setError('Unable to load comparison data. Try again.');
    }
  }, []);

  const applySelection = useCallback(
    (next: string[]) => {
      setSelection(next);
      setIssues([]);
      setPickerValue('');
      setCopyStatus('idle');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', buildComparePath(next));
      }
      void loadCompare(next);
    },
    [loadCompare],
  );

  const addCourse = useCallback(
    (courseId: string) => {
      if (
        !courseId ||
        selection.includes(courseId) ||
        selection.length >= COMPARE_MAX_COURSES ||
        !catalog.some((course) => course.courseId === courseId)
      ) {
        return;
      }
      applySelection([...selection, courseId]);
    },
    [applySelection, catalog, selection],
  );

  const removeCourse = useCallback(
    (courseId: string) => {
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
        setSelection(next);
        setIssues([]);
        setCopyStatus('idle');
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', buildComparePath(next));
        }
        setCompare(rows.length === 0 ? null : { ...compare, courses: rows });
        setError(null);
        setLoading(false);
        return;
      }

      applySelection(next);
    },
    [applySelection, compare, loading, selection],
  );

  const pickerOptions = useMemo(
    () => catalog.filter((course) => !selection.includes(course.courseId)),
    [catalog, selection],
  );
  const effectivePickerValue = pickerOptions.some(
    (course) => course.courseId === pickerValue,
  )
    ? pickerValue
    : (pickerOptions[0]?.courseId ?? '');
  const atMax = selection.length >= COMPARE_MAX_COURSES;
  const canChooseCourses =
    catalogAvailable && !atMax && pickerOptions.length > 0;

  const sharePath = buildComparePath(selection);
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
    <div className={`${tools.workspace} ${styles.page}`}>
      <header className={styles.masthead}>
        <h1 className={tools.title} ref={pageHeadingRef} tabIndex={-1}>
          Compare courses
        </h1>
        <p className={tools.subtitle}>
          Compare two or three public courses side by side without signing in.
        </p>
      </header>

      <div className={styles.stack}>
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
            {pickerOptions.length > 0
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
                  className={tools.sectionTitle}
                  id='choose-courses-title'
                  ref={chooseHeadingRef}
                  tabIndex={-1}
                >
                  Choose courses
                </h2>
              </div>
            </div>

            <div className={styles.controls}>
              <label className={styles.field}>
                <span>Add a course</span>
                <select
                  aria-label='Add a course'
                  ref={coursePickerRef}
                  value={effectivePickerValue}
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
                onClick={() => addCourse(effectivePickerValue)}
              >
                <IconListCheck size={18} aria-hidden />
                Add to compare
              </button>
            </div>

            {selection.length === 1 && (
              <p className={styles.muted} data-compare-hint>
                Add one more course to compare.
              </p>
            )}
            {selection.length === 0 && (
              <p className={styles.muted} data-compare-empty>
                Choose two or three public courses to start comparing.
              </p>
            )}
          </section>
        )}

        {catalogAvailable && !atMax && pickerOptions.length === 0 && (
          <section
            className={styles.panel}
            aria-labelledby='choose-courses-title'
          >
            <h2
              className={tools.sectionTitle}
              id='choose-courses-title'
              ref={chooseHeadingRef}
              tabIndex={-1}
            >
              Choose courses
            </h2>
            <p className={styles.muted} data-compare-empty>
              No public courses are available to compare.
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
                  onClick={() => void loadCompare(selection)}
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
                  isSaved={
                    bookmarks.hydrated && bookmarks.ids.includes(row.courseId)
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

        {selection.length > 0 && (
          <section
            className={styles.panel}
            aria-labelledby='share-comparison-title'
            data-compare-share
          >
            <h2 className={tools.sectionTitle} id='share-comparison-title'>
              Share this comparison
            </h2>
            <p className={styles.muted}>
              This link contains only the public course IDs in this order. It
              never includes review text, your saved shortlist, or account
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
      </div>
    </div>
  );
}
