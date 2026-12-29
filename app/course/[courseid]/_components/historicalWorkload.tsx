import 'server-only';
import { connection } from 'next/server';
import { isRecord } from '@/lib/typeGuards';
import styles from './historicalWorkload.module.css';
import WorkloadReading from './WorkloadReading';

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

function previewSection(input: unknown, courseId: string) {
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

  let match = null;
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
    if (id !== courseId) continue;
    if (match) return null;
    match = { term, section, hoursPerWeek, responses };
  }
  return match;
}

export async function historicalWorkload(courseId: string) {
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
  const row = previewSection(input, courseId);
  if (!row) return null;
  const { term, section, responses, hoursPerWeek } = row;
  return (
    <section
      className={styles.survey}
      aria-label='Historical CIOS workload'
      data-clarity-mask='true'
      data-nosnippet=''
    >
      <WorkloadReading
        label={
          <>
            CIOS <span>{term}</span>
          </>
        }
        hours={hoursPerWeek}
      >
        Section {section}, {responses}{' '}
        {responses === 1 ? 'response' : 'responses'}
      </WorkloadReading>
      <div className={styles.scale} aria-hidden='true'>
        <span>0</span>
        <span />
        <span />
        <span />
      </div>
      <details>
        <summary>About CIOS</summary>
        <p>
          Students reported time spent in class and on coursework. CIOS is
          separate from OMSHub reviews. The source does not specify how it
          summarizes these hours.
        </p>
        <p>Source: Georgia Tech CIOS via SGA Course Critique.</p>
      </details>
    </section>
  );
}
