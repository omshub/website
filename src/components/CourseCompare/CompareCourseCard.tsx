'use client';

import Link from 'next/link';
import { IconBookmark, IconCheck, IconX } from '@tabler/icons-react';
import {
  formatCompareTerm,
  type CompareCourseRow,
  type CompareScheduleTerm,
  type CompareYesNoCounts,
} from '@/lib/courseCompare';
import styles from './CourseCompare.module.css';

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
    <div className={styles.metric} data-compare-metric={metric}>
      <dt>{label}</dt>
      <dd data-compare-value>{value}</dd>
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
      className={styles.card}
      aria-labelledby={titleId}
      data-compare-course={row.courseId}
    >
      <header className={styles.cardHeader}>
        <div className={styles.courseIdentity}>
          <div className={styles.badges}>
            <span className={`${styles.badge} ${styles.courseBadge}`}>
              {row.courseId}
            </span>
            {row.isFoundational && (
              <span className={styles.badge}>Foundational</span>
            )}
            {isAnchor && <span className={styles.badge}>This course</span>}
          </div>
          <h3 className={styles.cardTitle} id={titleId}>
            {isAnchor ? (
              row.name
            ) : (
              <Link href={`/course/${row.courseId}`} prefetch={false}>
                {row.name}
              </Link>
            )}
          </h3>
        </div>
        {!isAnchor && (
          <button
            type='button'
            className={styles.iconButton}
            aria-label={`Remove ${row.courseId} from comparison`}
            onClick={onRemove}
            ref={removeButtonRef}
          >
            <IconX size={18} aria-hidden />
          </button>
        )}
      </header>

      <button
        type='button'
        className={
          isSaved ? `${styles.button} ${styles.savedAction}` : styles.button
        }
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
      </button>

      <dl className={styles.metrics}>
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

      <section aria-labelledby={logisticsTitleId}>
        <h4 className={styles.subheading} id={logisticsTitleId}>
          Reported logistics
        </h4>
        {!reviewDataAvailable || row.logistics === null ? (
          <p className={styles.muted} data-compare-logistics='unavailable'>
            Reported logistics unavailable.
          </p>
        ) : row.logistics.reportedReviews === 0 ? (
          <p className={styles.muted} data-compare-logistics='none'>
            No course logistics reported yet.
          </p>
        ) : (
          <>
            <p className={styles.reportNote}>
              Based on {row.logistics.reportedReviews} review
              {row.logistics.reportedReviews === 1 ? '' : 's'} that reported
              course details.
            </p>
            <dl className={styles.metrics}>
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
