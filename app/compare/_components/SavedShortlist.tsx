'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { IconAlertCircle } from '@tabler/icons-react';
import tools from '@/components/StudentTools.module.css';
import { COMPARE_MAX_COURSES } from '@/lib/compareSelection';
import type { CompareCourseOption } from '@/lib/courseCompare';
import styles from '../compare.module.css';

interface SavedShortlistProps {
  catalog: readonly CompareCourseOption[];
  savedIds: readonly string[];
  selection: readonly string[];
  hydrated: boolean;
  storageAvailable: boolean;
  onAddToCompare: (courseId: string) => void;
  onRemoveSaved: (courseId: string) => void;
  onFocusAddControl: () => void;
}

type SavedFocusTarget =
  { kind: 'neighbor'; courseId: string } | { kind: 'add' };

export default function SavedShortlist({
  catalog,
  savedIds,
  selection,
  hydrated,
  storageAvailable,
  onAddToCompare,
  onRemoveSaved,
  onFocusAddControl,
}: SavedShortlistProps) {
  const catalogById = new Map(
    catalog.map((course) => [course.courseId, course]),
  );
  const atMax = selection.length >= COMPARE_MAX_COURSES;
  const removeButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocusRef = useRef<SavedFocusTarget | null>(null);

  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;
    pendingFocusRef.current = null;
    if (pending.kind === 'neighbor') {
      const target = removeButtonRefs.current.get(pending.courseId);
      if (target) {
        target.focus();
        return;
      }
    }
    onFocusAddControl();
  }, [onFocusAddControl, savedIds]);

  function handleRemoveSaved(courseId: string) {
    const index = savedIds.indexOf(courseId);
    if (index < 0) return;
    const remaining = savedIds.filter((id) => id !== courseId);
    const neighborId = remaining[Math.min(index, remaining.length - 1)] ?? null;
    pendingFocusRef.current = neighborId
      ? { kind: 'neighbor', courseId: neighborId }
      : { kind: 'add' };
    onRemoveSaved(courseId);
  }

  return (
    <section
      className={styles.panel}
      aria-labelledby='saved-shortlist-title'
      data-saved-shortlist
    >
      <div className={styles.panelHeader}>
        <h2 className={tools.sectionTitle} id='saved-shortlist-title'>
          Saved shortlist
        </h2>
        <span
          className={styles.badge}
          data-saved-count
          role='status'
          aria-live='polite'
        >
          {hydrated ? savedIds.length : 0} saved
        </span>
      </div>
      <p className={styles.muted}>
        Saved only in this browser. Shared links never change this list.
      </p>

      {!hydrated ? (
        <p className={styles.muted} data-saved-loading>
          Loading saved shortlist…
        </p>
      ) : (
        <>
          {!storageAvailable && (
            <div
              className={`${styles.alert} ${styles.error}`}
              role='status'
              data-saved-storage-unavailable
            >
              <IconAlertCircle size={18} aria-hidden />
              <span>
                Shortlist storage is unavailable in this browser. Saved changes
                stay only until you reload this page.
              </span>
            </div>
          )}

          {savedIds.length === 0 ? (
            <p className={styles.muted} data-saved-empty>
              No saved courses yet. Use Save to shortlist on a compared course
              or bookmark a course page.
            </p>
          ) : (
            <ul className={styles.savedList}>
              {savedIds.map((courseId) => {
                const course = catalogById.get(courseId);
                const inComparison = selection.includes(courseId);
                return (
                  <li
                    key={courseId}
                    className={styles.savedItem}
                    data-saved-course={courseId}
                  >
                    <div className={styles.savedCourse}>
                      {course ? (
                        <Link
                          href={`/course/${courseId}`}
                          prefetch={false}
                          className={styles.savedCourseName}
                        >
                          {course.name}
                        </Link>
                      ) : (
                        <span className={styles.savedCourseName}>
                          {courseId} (unavailable course)
                        </span>
                      )}
                      <span className={styles.savedCourseId}>{courseId}</span>
                    </div>
                    <div className={styles.savedActions}>
                      {inComparison ? (
                        <span className={styles.badge}>In comparison</span>
                      ) : course ? (
                        <button
                          type='button'
                          className={`${styles.button} ${styles.primary}`}
                          disabled={atMax}
                          aria-label={`Add ${courseId} from saved shortlist to comparison`}
                          onClick={() => onAddToCompare(courseId)}
                        >
                          Add to compare
                        </button>
                      ) : null}
                      <button
                        type='button'
                        className={`${styles.button} ${styles.savedAction}`}
                        aria-label={`Remove ${courseId} from saved shortlist`}
                        ref={(element) => {
                          if (element) {
                            removeButtonRefs.current.set(courseId, element);
                          } else {
                            removeButtonRefs.current.delete(courseId);
                          }
                        }}
                        onClick={() => handleRemoveSaved(courseId)}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {atMax &&
            savedIds.some(
              (courseId) =>
                catalogById.has(courseId) && !selection.includes(courseId),
            ) && (
              <p className={styles.muted}>
                Remove a course from the comparison to add another.
              </p>
            )}
        </>
      )}
    </section>
  );
}
