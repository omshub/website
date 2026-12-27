import { Container, Title } from '@mantine/core';
import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { studentResourceMetadata } from '@/lib/studentResourceMetadata';
import { loadTuition, loadTuitionHistory } from '@/lib/studentResources';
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
import styles from './costs.module.css';

export const metadata = studentResourceMetadata(
  '/costs',
  'Tuition and fees',
  'Estimate Georgia Tech OMS tuition and mandatory fees by term, program, residency and credit hours. Compare historical costs and check final payment deadlines.',
);

function unavailable(error: unknown) {
  unstable_rethrow(error);
  return undefined;
}

export default async function CostsPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const [{ term, lang }, schedule, history] = await Promise.all([
    searchParams,
    loadTuition().catch(unavailable),
    loadTuitionHistory().catch(unavailable),
  ]);

  const requested = Array.isArray(term) ? '' : term;
  const initialTerm =
    requested ?? (schedule && defaultTerm(schedule.terms, new Date()));

  return (
    <Container size={1120} py='sm' className={styles.page}>
      <Title order={1} size='1.75rem' fw={600}>
        Tuition and fees
      </Title>
      {schedule ? (
        <p className={styles.intro}>
          Estimates are in US dollars, not your account balance or official
          policy.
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
          <Title order={2} size='1.35rem' fw={600} mt='xl' id='rates'>
            Rates and final payment deadlines
          </Title>
          <p className={styles.intro}>
            Georgia Tech Bursar’s Office and Registrar’s Academic Calendar.
            Snapshot as of{' '}
            <time dateTime={schedule.asOf}>{calendarDate(schedule.asOf)}</time>.
            All deadlines use Georgia time (ET).
          </p>
          {schedule.terms.map(({ term, rates, fee, paymentDeadline }) => (
            <table key={term} className={styles.rates}>
              <caption>{getTermLabel(term)} tuition per credit hour</caption>
              <thead>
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
    </Container>
  );
}
