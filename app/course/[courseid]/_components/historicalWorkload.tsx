import 'server-only';
import { connection } from 'next/server';
import type { ReactElement } from 'react';
import { isRecord } from '@/lib/typeGuards';
import styles from './historicalWorkload.module.css';
import WorkloadReading from './WorkloadReading';

const seasons = ['Spring', 'Summer', 'Fall'];

export type SurveyTerm = {
  term: string;
  slot: number;
  section: string;
  hours: number;
  responses: number;
};

export type HistoricalWorkload = {
  timeline: SurveyTerm[] | null;
  content: ReactElement;
} | null;

function eligibleCourse(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    /^[A-Z]+-\d{4}$/.test(id) &&
    !/-(8803|8813|8823)$/.test(id)
  );
}

function coveredTerm(term: unknown): term is string {
  if (typeof term !== 'string' || !/^(Spring|Summer|Fall) 20\d{2}$/.test(term))
    return false;
  const year = Number(term.slice(-4));
  return (
    term === 'Fall 2014' ||
    (year > 2014 && year < 2024) ||
    term === 'Spring 2024'
  );
}

function previewTerms(input: unknown, courseId: string) {
  if (
    !isRecord(input) ||
    Object.keys(input).length !== 5 ||
    input.source !== 'course-critique' ||
    typeof input.project !== 'string' ||
    !input.project ||
    input.project !== process.env.VERCEL_PROJECT_ID ||
    typeof input.branch !== 'string' ||
    !input.branch ||
    input.branch !== process.env.VERCEL_GIT_COMMIT_REF ||
    typeof input.commit !== 'string' ||
    !/^[a-f0-9]{40}$/.test(input.commit) ||
    input.commit !== process.env.VERCEL_GIT_COMMIT_SHA ||
    !Array.isArray(input.sections)
  )
    return null;

  const previous = new Map<string, number>();
  const terms: SurveyTerm[] = [];
  for (const row of input.sections) {
    if (!Array.isArray(row) || row.length !== 5) return null;
    const [id, term, section, hoursPerWeek, responses] = row;
    if (
      !eligibleCourse(id) ||
      !coveredTerm(term) ||
      typeof section !== 'string' ||
      !/^O\d{2}$/.test(section) ||
      typeof hoursPerWeek !== 'number' ||
      !Number.isFinite(hoursPerWeek) ||
      hoursPerWeek < 0 ||
      hoursPerWeek > 168 ||
      typeof responses !== 'number' ||
      !Number.isSafeInteger(responses) ||
      responses <= 0
    )
      return null;
    const [season, year] = term.split(' ');
    const slot = Number(year) * 3 + seasons.indexOf(season);
    if (slot <= (previous.get(id) ?? -1)) return null;
    previous.set(id, slot);
    if (id === courseId) {
      terms.push({ term, slot, section, hours: hoursPerWeek, responses });
    }
  }
  return terms;
}

export async function historicalWorkload(
  courseId: string,
): Promise<HistoricalWorkload> {
  if (
    process.env.VERCEL !== '1' ||
    process.env.VERCEL_ENV !== 'preview' ||
    process.env.VERCEL_GIT_REPO_OWNER !== 'omshub' ||
    process.env.VERCEL_GIT_REPO_SLUG !== 'website' ||
    !eligibleCourse(courseId)
  )
    return null;

  await connection();
  const raw = process.env.OMSHUB_CIOS_PREVIEW;
  if (!raw) return null;
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return null;
  }
  const terms = previewTerms(input, courseId);
  if (!terms?.length) return null;
  const timeline = terms.length >= 4 ? terms : null;
  const latest = terms[terms.length - 1];
  return {
    timeline,
    content: (
      <>
        {!timeline && (
          <>
            <WorkloadReading
              label={
                <>
                  CIOS <span>{latest.term}</span>
                </>
              }
              hours={latest.hours}
            >
              Section {latest.section}, {latest.responses}{' '}
              {latest.responses === 1 ? 'response' : 'responses'}
            </WorkloadReading>
            <div className={styles.scale} aria-hidden='true'>
              <span>0</span>
              <span />
              <span />
              <span />
            </div>
          </>
        )}
        <p>
          Georgia Tech’s Course-Instructor Opinion Survey (CIOS) asks about time
          in class and on coursework. It’s separate from OMSHub reviews.
        </p>
        <p>
          Source: Georgia Tech CIOS via SGA Course Critique. The source doesn’t
          say how responses were combined.
        </p>
      </>
    ),
  };
}
