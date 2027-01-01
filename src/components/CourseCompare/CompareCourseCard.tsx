'use client';

import Link from 'next/link';
import { IconBookmark, IconCheck, IconX } from '@tabler/icons-react';
import {
  formatCompareTerm,
  type CompareCourseRow,
  type CompareScheduleTerm,
  type CompareYesNoCounts,
} from '@/lib/courseCompare';
import { CompareAction, CompareBadge, CompareNote } from './CompareControls';

interface CompareCourseCardProps {
  row: CompareCourseRow;
  statsAvailable: boolean;
  reviewDataAvailable: boolean;
  schedule: CompareScheduleTerm | null;
  isAnchor: boolean;
  isSaved: boolean;
  onToggleSaved: () => void;
  onRemove: () => void;
  removeButtonRef?: (element: HTMLButtonElement | null) => void;
}

function MetricRow({
  label,
  metric,
  value,
}: {
  label: string;
  metric: string;
  value: string;
}) {
  return (
    <div
      className='grid grid-cols-[fit-content(60%)_minmax(0,1fr)] items-baseline gap-3 border-0 border-b border-solid border-st-line py-[0.45rem] text-[0.875rem] leading-[1.4] last:border-b-0'
      data-compare-metric={metric}
    >
      <dt className='min-w-0 text-st-muted'>{label}</dt>
      <dd
        className='m-0 min-w-0 text-right font-semibold text-st-ink tabular-nums'
        data-compare-value
      >
        {value}
      </dd>
    </div>
  );
}

function formatYesNo(counts: CompareYesNoCounts) {
  if (counts.yes + counts.no === 0) return 'Not reported';
  return `${counts.yes} yes · ${counts.no} no`;
}

function scheduleValue(
  schedule: CompareScheduleTerm | null,
  sectionCount: number | null,
) {
  if (!schedule || sectionCount === null) return 'Schedule unavailable';
  if (sectionCount === 0) return `Not listed in ${schedule.termName}`;
  return `${schedule.termName} · ${sectionCount} section${
    sectionCount === 1 ? '' : 's'
  } listed`;
}

export default function CompareCourseCard({
  row,
  statsAvailable,
  reviewDataAvailable,
  schedule,
  isAnchor,
  isSaved,
  onToggleSaved,
  onRemove,
  removeButtonRef,
}: CompareCourseCardProps) {
  const titleId = `compare-${row.courseId}-title`;
  const logisticsTitleId = `compare-${row.courseId}-logistics-title`;
  const workloadValue = !statsAvailable
    ? 'Unavailable'
    : row.workload === null
      ? 'Not reported'
      : `${row.workload.toFixed(1)} h/wk`;
  const difficultyValue = !statsAvailable
    ? 'Unavailable'
    : row.difficulty === null
      ? 'Not reported'
      : `${row.difficulty.toFixed(1)} / 5`;
  const ratingValue = !statsAvailable
    ? 'Unavailable'
    : row.rating === null
      ? 'Not reported'
      : `${row.rating.toFixed(1)} / 5`;
  const reviewCountValue = !statsAvailable
    ? 'Unavailable'
    : row.reviewCount === null
      ? 'Not reported'
      : `${row.reviewCount} review${row.reviewCount === 1 ? '' : 's'}`;
  const latestTermValue = !reviewDataAvailable
    ? 'Unavailable'
    : (formatCompareTerm(row.latestReviewTerm) ?? 'Not reported');

  return (
    <article
      className='row-span-9 grid min-w-0 grid-cols-1 grid-rows-subgrid gap-0 rounded-lg border border-t-3 border-solid border-st-line border-t-st-gold bg-st-surface p-4 md:p-4.5'
      aria-labelledby={titleId}
      data-compare-course={row.courseId}
    >
      <header className='flex items-start justify-between gap-2'>
        <div className='min-w-0'>
          <div className='mb-1.5 flex flex-wrap gap-1.5'>
            <CompareBadge course>{row.courseId}</CompareBadge>
            {row.isFoundational && <CompareBadge>Foundational</CompareBadge>}
            {isAnchor && <CompareBadge>This course</CompareBadge>}
          </div>
          <h3
            className='m-0 text-[1.0625rem] leading-[1.3] font-[650] text-balance'
            id={titleId}
          >
            {isAnchor ? (
              row.name
            ) : (
              <Link
                className='text-st-link underline-offset-[0.18em] hover:decoration-2'
                href={`/course/${row.courseId}`}
                prefetch={false}
              >
                {row.name}
              </Link>
            )}
          </h3>
        </div>
        {!isAnchor && (
          <CompareAction
            variant='icon'
            aria-label={`Remove ${row.courseId} from comparison`}
            onClick={onRemove}
            ref={removeButtonRef}
          >
            <IconX size={18} aria-hidden />
          </CompareAction>
        )}
      </header>

      <CompareAction
        variant='save'
        aria-pressed={isSaved}
        aria-label={
          isSaved
            ? `Remove ${row.courseId} from shortlist`
            : `Save ${row.courseId} to shortlist`
        }
        onClick={onToggleSaved}
      >
        {isSaved ? (
          <IconCheck size={16} aria-hidden />
        ) : (
          <IconBookmark size={16} aria-hidden />
        )}
        {isSaved ? 'Saved in shortlist' : 'Save to shortlist'}
      </CompareAction>

      <dl className='row-span-6 m-0 mt-3 grid grid-cols-1 grid-rows-subgrid border-0 border-t border-solid border-st-line'>
        <MetricRow
          label='Average workload'
          metric='workload'
          value={workloadValue}
        />
        <MetricRow
          label='Average difficulty'
          metric='difficulty'
          value={difficultyValue}
        />
        <MetricRow label='Average rating' metric='rating' value={ratingValue} />
        <MetricRow
          label='Review count'
          metric='review-count'
          value={reviewCountValue}
        />
        <MetricRow
          label='Latest review term'
          metric='latest-term'
          value={latestTermValue}
        />
        <MetricRow
          label='Latest schedule'
          metric='schedule'
          value={scheduleValue(schedule, row.scheduleSectionCount)}
        />
      </dl>

      <section className='mt-3' aria-labelledby={logisticsTitleId}>
        <h4
          className='m-0 mt-0.5 text-[1rem] leading-[1.3] text-st-ink'
          id={logisticsTitleId}
        >
          Reported logistics
        </h4>
        {!reviewDataAvailable || row.logistics === null ? (
          <CompareNote data-compare-logistics='unavailable'>
            Reported logistics unavailable.
          </CompareNote>
        ) : row.logistics.reportedReviews === 0 ? (
          <CompareNote data-compare-logistics='none'>
            No course logistics reported yet.
          </CompareNote>
        ) : (
          <>
            <p className='my-1.5 text-[0.8125rem] leading-[1.45] text-st-muted'>
              Based on {row.logistics.reportedReviews} review
              {row.logistics.reportedReviews === 1 ? '' : 's'} that reported
              course details.
            </p>
            <dl className='m-0 grid border-0 border-t border-solid border-st-line'>
              <MetricRow
                label='Group work'
                metric='group-work'
                value={formatYesNo(row.logistics.groupProjects)}
              />
              <MetricRow
                label='Writing assignments'
                metric='writing-assignments'
                value={formatYesNo(row.logistics.writingAssignments)}
              />
              <MetricRow
                label='Exams/quizzes'
                metric='exams-quizzes'
                value={formatYesNo(row.logistics.examsQuizzes)}
              />
              <MetricRow
                label='Mandatory readings'
                metric='mandatory-readings'
                value={formatYesNo(row.logistics.mandatoryReadings)}
              />
              <MetricRow
                label='Programming assignments'
                metric='programming-assignments'
                value={formatYesNo(row.logistics.programmingAssignments)}
              />
              <MetricRow
                label='Provided dev environment'
                metric='provided-dev-env'
                value={formatYesNo(row.logistics.providedDevEnv)}
              />
              <MetricRow
                label='Relevant work experience'
                metric='relevant-work-experience'
                value={formatYesNo(row.logistics.relevantWorkExperience)}
              />
            </dl>
          </>
        )}
      </section>
    </article>
  );
}
