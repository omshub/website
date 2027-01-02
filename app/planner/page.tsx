import { unstable_rethrow } from 'next/navigation';
import { studentTools as tools } from '@/components/studentTools';
import { studentResourceMetadata } from '@/lib/studentResourceMetadata';
import { loadTuition } from '@/lib/studentResources';
import { getCourseStats } from '@/lib/staticData';
import { weeklyHours } from './_lib/workload';
import { programs as labels } from '../costs/format';
import { programs } from './_lib';
import Planner from './Planner';
import BrowserPlanner from './BrowserPlanner';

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
    <div
      className={`${tools.workspace} pt-3.5! wrap-anywhere [&_a]:text-st-link [&_a]:underline-offset-[0.18em] [&_svg]:flex-none has-[[data-moving]]:[&_:is(a,button,input,select,summary,[tabindex])]:scroll-mb-28 print:scheme-light print:[&_svg]:hidden print:[&_h2]:break-after-avoid`}
    >
      <header className='mb-2 flex flex-wrap items-baseline justify-between gap-2'>
        <h1
          id='planner-title'
          tabIndex={-1}
          className={`${tools.title} text-[clamp(1.875rem,3vw,2.375rem)]!`}
        >
          Degree planner
        </h1>
      </header>
      {resources === undefined ? (
        <BrowserPlanner />
      ) : (
        <Planner schedule={resources[0]} workloads={resources[1]} />
      )}
      <details className='mt-4 border-0 border-t border-solid border-st-line print:hidden'>
        <summary className='cursor-pointer py-4 font-semibold text-st-link'>
          Degree requirements by program
        </summary>
        <p className='m-0 mt-3 max-w-[74ch] text-st-muted'>
          This is a planning aid, not an official degree audit. Confirm your
          catalog year, grades and any exceptions with your advisor.
        </p>
        <dl className='mx-0 my-6 grid gap-6 md:grid-cols-3 [&_dt]:mb-1 [&_dt]:font-[650]'>
          {labels.map(({ value, label }) => {
            const program = programs[value];
            return (
              <div className='break-inside-avoid' key={value}>
                <dt>
                  {label} ({program.name})
                </dt>
                <dd className='m-0 text-sm/normal text-st-muted'>
                  <strong>{program.credits} credits.</strong> Choose one of{' '}
                  {program.tracks.length}{' '}
                  {value === 'cs' ? 'specializations' : 'tracks'}:{' '}
                  {program.tracks.map((track) => track.name).join(', ')}.
                </dd>
              </div>
            );
          })}
        </dl>
        <p className='m-0 mt-3 max-w-[74ch] text-st-muted'>
          A planned course is not a confirmed offering. Check the{' '}
          <a href='/schedule'>course schedule</a> and review{' '}
          <a href='/costs'>tuition and fees</a> before registering.
        </p>
      </details>
    </div>
  );
}
