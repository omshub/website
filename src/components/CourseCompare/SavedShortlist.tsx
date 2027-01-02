'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { COMPARE_MAX_COURSES } from '@/lib/compareSelection';
import type { CompareCourseOption } from '@/lib/courseCompare';
import {
  CompareAction,
  CompareBadge,
  CompareNote,
  CompareNotice,
  ComparePanel,
} from './CompareControls';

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
    <ComparePanel
      titleId='saved-shortlist-title'
      title='Saved shortlist'
      data-saved-shortlist
      aside={
        <CompareBadge data-saved-count role='status' aria-live='polite'>
          {hydrated ? savedIds.length : 0} saved
        </CompareBadge>
      }
    >
      <CompareNote>
        Saved only in this browser. Shared links never change this list.
      </CompareNote>

      {!hydrated ? (
        <CompareNote data-saved-loading>Loading saved shortlist…</CompareNote>
      ) : (
        <>
          {!storageAvailable && (
            <CompareNotice data-saved-storage-unavailable>
              Shortlist storage is unavailable in this browser. Saved changes
              stay only until you reload this page.
            </CompareNotice>
          )}

          {savedIds.length === 0 ? (
            <CompareNote data-saved-empty>
              No saved courses yet. Use Save to shortlist on a compared course
              or bookmark a course page.
            </CompareNote>
          ) : (
            <ul className='m-0 mt-3 grid list-none gap-2 p-0'>
              {savedIds.map((courseId) => {
                const course = catalogById.get(courseId);
                const inComparison = selection.includes(courseId);
                return (
                  <li
                    key={courseId}
                    className='flex flex-wrap items-center justify-between gap-2 rounded-md border border-solid border-st-line bg-st-canvas px-3 py-2'
                    data-saved-course={courseId}
                  >
                    <div className='min-w-0'>
                      {course ? (
                        <Link
                          href={`/course/${courseId}`}
                          prefetch={false}
                          className='block text-[0.875rem] font-semibold text-st-link underline-offset-[0.18em]'
                        >
                          {course.name}
                        </Link>
                      ) : (
                        <span className='block'>
                          {courseId} (unavailable course)
                        </span>
                      )}
                      <span className='block text-[0.75rem] text-st-muted'>
                        {courseId}
                      </span>
                    </div>
                    <div className='flex flex-wrap items-center gap-1.5'>
                      {inComparison ? (
                        <CompareBadge>In comparison</CompareBadge>
                      ) : course ? (
                        <CompareAction
                          disabled={atMax}
                          aria-label={`Add ${courseId} from saved shortlist to comparison`}
                          onClick={() => onAddToCompare(courseId)}
                        >
                          Add to compare
                        </CompareAction>
                      ) : null}
                      <CompareAction
                        variant='remove'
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
                      </CompareAction>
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
              <CompareNote>
                Remove a course from the comparison to add another.
              </CompareNote>
            )}
        </>
      )}
    </ComparePanel>
  );
}
