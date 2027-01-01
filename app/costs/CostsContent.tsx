import Link from 'next/link';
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
    <div
      className={`${tools.workspace} [&_a]:font-semibold [&_a]:text-st-link [&_a]:underline-offset-[.2em] [&_a:hover]:decoration-2`}
    >
      <h1 className={tools.title}>Tuition and fees</h1>
      {schedule ? (
        <p className={tools.subtitle}>
          Compare the same course load across terms in US dollars.
        </p>
      ) : (
        <>
          <p role='alert'>
            Current tuition, fees and payment deadlines are unavailable right
            now.
          </p>
          <a href={studentPath('/costs', { term, lang })}>Retry</a> or{' '}
          <Link href={studentPath('/documents', { term, lang })}>
            read student documents
          </Link>
          .
        </>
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
        <>
          <h2 className={tools.sectionTitle} id='rates'>
            Rates and final payment deadlines
          </h2>
          <p className='mt-2 mb-6 max-w-[75ch] text-sm text-st-muted'>
            Georgia Tech Bursar’s Office and Registrar’s Academic Calendar.
            Snapshot as of{' '}
            <time dateTime={schedule.asOf}>{calendarDate(schedule.asOf)}</time>.
            All deadlines use Georgia time (ET).
          </p>
          {schedule.terms.map(({ term, rates, fee, paymentDeadline }) => (
            <table
              key={term}
              className='mt-6 w-full border-collapse text-right text-[.9375rem] max-[36.01rem]:text-[.8125rem] max-[36.01rem]:wrap-anywhere print:break-inside-avoid [&_tr]:border-0 [&_tr]:border-b [&_tr]:border-solid [&_tr]:border-st-line [&_th]:font-semibold [&_th:first-child]:text-left [&_tr>*]:px-3 [&_tr>*]:py-2.5 max-[36.01rem]:[&_tr>*]:px-0.5 max-[36.01rem]:[&_tr>*]:py-2'
            >
              <caption className='pb-2 text-left text-[1.0625rem] font-semibold'>
                {getTermLabel(term)} tuition per credit hour
              </caption>
              <thead className='bg-st-subtle'>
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
        </>
      )}
    </div>
  );
}
