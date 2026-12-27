import { unstable_rethrow } from 'next/navigation';
import { studentResourceMetadata } from '@/lib/studentResourceMetadata';
import { loadTuition, loadTuitionHistory } from '@/lib/studentResources';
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

export default async function CostsPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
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
