import { unstable_rethrow } from 'next/navigation';
import tools from '@/components/StudentTools.module.css';
import { studentResourceMetadata } from '@/lib/studentResourceMetadata';
import { loadTuition } from '@/lib/studentResources';
import { getCourseStats } from '@/lib/staticData';
import { weeklyHours } from './_lib/workload';
import { programs as labels } from '../costs/format';
import { programs } from './_lib';
import Planner from './Planner';
import BrowserPlanner from './BrowserPlanner';
import styles from './planner.module.css';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const metadata = studentResourceMetadata(
    '/planner',
    'Georgia Tech degree planner for OMSCS, OMSA and OMSCyber',
    'Plan courses by semester, check track requirements and estimate tuition and fees for Georgia Tech’s online master’s programs.',
  );
  return Object.keys(await searchParams).length
    ? { ...metadata, robots: { index: false, follow: true } }
    : metadata;
}

export default async function PlannerPage() {
  const resources =
    process.env.browserCourseData === 'true'
      ? undefined
      : await Promise.all([
          loadTuition().catch((error: unknown) => {
            unstable_rethrow(error);
            return null;
          }),
          getCourseStats().then(weeklyHours),
        ]);

  return (
    <div className={`${tools.workspace} ${styles.page}`}>
      <header className={styles.masthead}>
        <h1 className={tools.title}>Degree planner</h1>
        <p className={tools.subtitle}>
          Compare semesters and check your degree requirements. No account
          required.
        </p>
      </header>
      {resources === undefined ? (
        <BrowserPlanner />
      ) : (
        <Planner schedule={resources[0]} workloads={resources[1]} />
      )}
      <section aria-label='Program overview' className={styles.overview}>
        <h2 className={tools.sectionTitle}>Degree requirements by program</h2>
        <p>
          This is a planning aid, not an official degree audit. Confirm your
          catalog year, grades and any exceptions with your advisor.
        </p>
        <dl>
          {labels.map(({ value, label }) => {
            const program = programs[value];
            return (
              <div key={value}>
                <dt>
                  {label} ({program.name})
                </dt>
                <dd>
                  <strong>{program.credits} credits.</strong> Choose one of{' '}
                  {program.tracks.length}{' '}
                  {value === 'cs' ? 'specializations' : 'tracks'}:{' '}
                  {program.tracks.map((track) => track.name).join(', ')}.
                </dd>
              </div>
            );
          })}
        </dl>
        <p>
          A planned course is not a confirmed offering. Check the{' '}
          <a href='/schedule'>course schedule</a> and review{' '}
          <a href='/costs'>tuition and fees</a> before registering.
        </p>
      </section>
    </div>
  );
}
