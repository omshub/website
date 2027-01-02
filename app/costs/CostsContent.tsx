import Link from 'next/link';
import { Alert, Paper } from '@mantine/core';
import { tableHeadClass } from '../_components/CourseTableCells';
import { studentTools as tools } from '@/components/studentTools';
import type { TuitionSchedule, TuitionHistory } from '@/lib/studentResources';
import { getTermLabel } from '../schedule/_lib/semesters';
import CostEstimator from './CostEstimator';
import {
  calendarDate,
  Deadline,
  money,
  programs,
  residencies,
  studentPath,
  type Query,
} from './format';
import { defaultTerm } from './term';

export default function CostsContent({
  term,
  lang,
  schedule,
  history,
}: Query & {
  schedule?: TuitionSchedule;
  history?: TuitionHistory;
}) {
  const requested = Array.isArray(term) ? '' : term;
  const initialTerm =
    requested ?? (schedule && defaultTerm(schedule.terms, new Date()));

  return (
    <div className='flex flex-col gap-6 [&_a]:font-semibold [&_a]:text-st-link [&_a]:underline-offset-[.2em] [&_a:hover]:decoration-2'>
      {!schedule && (
        <Alert color='orange'>
          Current tuition, fees and payment deadlines are unavailable right now.{' '}
          <a href={studentPath('/costs', { term, lang })}>Retry</a> or{' '}
          <Link href={studentPath('/documents', { term, lang })}>
            read student documents
          </Link>
          .
        </Alert>
      )}
      {(schedule || history) && (
        <CostEstimator
          key={initialTerm}
          terms={schedule?.terms ?? []}
          scheduleAsOf={schedule?.asOf}
          history={history}
          initialTerm={initialTerm}
          lang={lang}
        />
      )}
      {schedule && (
        <Paper
          component='section'
          withBorder
          radius='lg'
          className='p-4 sm:p-6'
        >
          <h2 className={tools.sectionTitle} id='rates'>
            Rates and final payment deadlines
          </h2>
          <p className='m-0 mt-1 max-w-[75ch] text-sm text-st-muted'>
            Georgia Tech Bursar’s Office and Registrar’s Academic Calendar.
            Snapshot as of{' '}
            <time dateTime={schedule.asOf}>{calendarDate(schedule.asOf)}</time>.
            All deadlines use Georgia time (ET).
          </p>
          {schedule.terms.map(({ term, rates, fee, paymentDeadline }) => (
            <table
              key={term}
              className='mt-6 w-full border-collapse text-right text-sm max-[36rem]:text-xs max-[36rem]:wrap-anywhere print:break-inside-avoid [&_th]:font-semibold [&_th:first-child]:text-left [&_tr]:border-0 [&_tr]:border-b [&_tr]:border-solid [&_tr]:border-st-line [&_tr>*]:px-3 [&_tr>*]:py-2.5 max-[36rem]:[&_tr>*]:px-0.5'
            >
              <caption className='pb-2 text-left text-base font-semibold'>
                {getTermLabel(term)} tuition per credit hour
              </caption>
              <thead
                className={`${tableHeadClass} text-white print:bg-white print:text-black`}
              >
                <tr>
                  <th scope='col'>Program</th>
                  {residencies.map(({ value, label }) => (
                    <th key={value} scope='col'>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {programs.map(({ value: program, label }) => (
                  <tr key={program}>
                    <th scope='row'>{label}</th>
                    {residencies.map(({ value }) => (
                      <td key={value}>{money(rates[program][value])}</td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope='row'>Term fee</th>
                  <td colSpan={3}>
                    {money(fee.below)} below {fee.threshold} credits;{' '}
                    {money(fee.atOrAbove)} at {fee.threshold} or more
                  </td>
                </tr>
                <tr>
                  <th scope='row'>Final payment</th>
                  <td colSpan={3}>
                    <Deadline deadline={paymentDeadline} />
                  </td>
                </tr>
              </tbody>
            </table>
          ))}
        </Paper>
      )}
    </div>
  );
}
