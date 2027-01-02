import 'server-only';
import { createHash } from 'node:crypto';
import { connection } from 'next/server';
import type { ReactElement } from 'react';
import {
  getPublicWorkloads,
  type WorkloadReports,
} from '@/lib/supabase/publicReviews';
import { isRecord } from '@/lib/typeGuards';
import { productionProjectSha256, sectionsSha256 } from './ciosRelease';
import WorkloadReading from './WorkloadReading';

const seasons = ['Spring', 'Summer', 'Fall'];

export type SurveyTerm = {
  term: string;
  slot: number;
  section: string;
  hours: number;
  responses: number;
};

export type SurveyTimeline = {
  terms: SurveyTerm[];
  averageHours: string;
  reports: WorkloadReports | null;
};

export type HistoricalWorkload = {
  timeline: SurveyTimeline | null;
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

function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function sha256(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

async function deploymentTerms(courseId: string) {
  const { VERCEL_ENV, VERCEL_TARGET_ENV, VERCEL_GIT_PROVIDER } = process.env;
  if (
    process.env.VERCEL !== '1' ||
    process.env.VERCEL_GIT_REPO_OWNER !== 'omshub' ||
    process.env.VERCEL_GIT_REPO_SLUG !== 'website' ||
    (VERCEL_GIT_PROVIDER !== undefined && VERCEL_GIT_PROVIDER !== 'github') ||
    (VERCEL_TARGET_ENV !== undefined && VERCEL_TARGET_ENV !== VERCEL_ENV)
  )
    return null;

  if (VERCEL_ENV === 'production') {
    const project = process.env.VERCEL_PROJECT_ID;
    const raw = process.env.OMSHUB_CIOS_COURSES;
    if (
      process.env.NODE_ENV !== 'production' ||
      process.env.browserCourseData === 'true' ||
      process.env.VERCEL_GIT_COMMIT_REF !== 'main' ||
      process.env.OMSHUB_CIOS_PREVIEW !== undefined ||
      !project ||
      sha256(project) !== productionProjectSha256 ||
      !raw ||
      sha256(raw) !== sectionsSha256
    )
      return null;
    return courseTerms(parse(raw), courseId);
  }

  if (VERCEL_ENV !== 'preview' || process.env.OMSHUB_CIOS_COURSES !== undefined)
    return null;
  await connection();
  const raw = process.env.OMSHUB_CIOS_PREVIEW;
  if (!raw) return null;
  const input = parse(raw);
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
    input.commit !== process.env.VERCEL_GIT_COMMIT_SHA
  )
    return null;
  const terms = courseTerms(input.sections, courseId);
  if (!terms || sha256(JSON.stringify(input.sections)) !== sectionsSha256)
    return null;
  return terms;
}

function courseTerms(sections: unknown, courseId: string) {
  if (!Array.isArray(sections)) return null;
  const previous = new Map<string, number>();
  const terms: SurveyTerm[] = [];
  for (const row of sections) {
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

function averageHours(terms: SurveyTerm[]) {
  // Sum in hundredths, increasing precision only for finer readings.
  let scale = BigInt(100);
  let total = BigInt(0);
  for (const { hours } of terms) {
    const [decimal, exponent = '0'] = String(hours).split('e');
    const [whole, fraction = ''] = decimal.split('.');
    const units = BigInt(10) ** BigInt(fraction.length - Number(exponent));
    if (units > scale) {
      total *= units / scale;
      scale = units;
    }
    total += BigInt(whole + fraction) * (scale / units);
  }

  const divisor = BigInt(terms.length) * (scale / BigInt(100));
  const hundredths = (total + divisor / BigInt(2)) / divisor;
  return (Number(hundredths) / 100).toFixed(2);
}

export async function historicalWorkload(
  courseId: string,
): Promise<HistoricalWorkload> {
  if (!eligibleCourse(courseId)) return null;
  const terms = await deploymentTerms(courseId);
  if (!terms?.length) return null;
  const reports = await getPublicWorkloads(courseId).catch(() => null);
  const [single] = terms;
  const timeline =
    terms.length > 1 || (reports && Object.keys(reports).length)
      ? {
          terms,
          reports,
          averageHours:
            terms.length === 1 ? String(single.hours) : averageHours(terms),
        }
      : null;
  return {
    timeline,
    content: (
      <>
        {!timeline && (
          <>
            <WorkloadReading
              label={
                <>
                  CIOS{' '}
                  <span className='ml-1 font-normal whitespace-nowrap'>
                    {single.term}
                  </span>
                </>
              }
              hours={single.hours}
            >
              1 semester: Section {single.section}, {single.responses}{' '}
              {single.responses === 1 ? 'response' : 'responses'}
            </WorkloadReading>
            <div
              className='mt-1.25 grid grid-cols-[1fr_1fr_1fr_0] text-[0.75rem] [counter-reset:tick]'
              aria-hidden='true'
            >
              <span>0</span>
              {[1, 2, 3].map((tick) => (
                <span
                  key={tick}
                  className='w-max -translate-x-1/2 [counter-increment:tick_calc(var(--hours)/3)] before:content-[counter(tick)] last:-translate-x-full'
                />
              ))}
            </div>
          </>
        )}
        {terms.length > 1 && (
          <p>Each verified semester counts equally in the CIOS average.</p>
        )}
        <p>
          Georgia Tech’s Course-Instructor Opinion Survey (CIOS) asks about time
          in class and on coursework. It’s separate from OMSHub reviews.
        </p>
        <p>
          Source: Georgia Tech CIOS via SGA Course Critique. The source doesn’t
          say how it combines responses within a section.
        </p>
      </>
    ),
  };
}
