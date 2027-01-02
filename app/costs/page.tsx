import { unstable_rethrow } from 'next/navigation';
import { studentResourceMetadata } from '@/lib/studentResourceMetadata';
import { loadTuition, loadTuitionHistory } from '@/lib/studentResources';
import { studentTools as tools } from '@/components/studentTools';
import PageLayout from '../_components/PageLayout';
import BrowserCosts from './BrowserCosts';
import CostsContent from './CostsContent';
import type { Query } from './format';

export const metadata = studentResourceMetadata(
  '/costs',
  'Tuition and fees',
  'Estimate Georgia Tech OMS tuition and mandatory fees by term, program, residency and credit hours. Compare historical costs and check final payment deadlines.',
);

function unavailable(error: unknown) {
  unstable_rethrow(error);
  return undefined;
}

async function costsContent(searchParams: Promise<Query>) {
  if (process.env.browserCourseData === 'true') {
    const { term, lang } = await searchParams;
    return <BrowserCosts term={term} lang={lang} />;
  }
  const [{ term, lang }, schedule, history] = await Promise.all([
    searchParams,
    loadTuition().catch(unavailable),
    loadTuitionHistory().catch(unavailable),
  ]);
  return <CostsContent {...{ term, lang, schedule, history }} />;
}

export default async function CostsPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return (
    <PageLayout
      badge='Program Costs'
      title='Tuition and Fees'
      description='Compare the same course load across terms in US dollars and check payment deadlines.'
    >
      <div className={tools.workspace}>{await costsContent(searchParams)}</div>
    </PageLayout>
  );
}
