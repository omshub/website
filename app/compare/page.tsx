import type { Metadata } from 'next';
import { COMPARE_QUERY_PARAM } from '@/lib/compareSelection';
import { loadComparePage } from '@/lib/compareDataServer';
import CourseCompare from './_components/CourseCompare';

export const metadata: Metadata = {
  title: 'Compare Courses',
  description:
    'Compare up to three Georgia Tech OMS courses side by side, save a local shortlist, and share an ordered link without signing in.',
  robots: {
    index: false,
    follow: true,
  },
};

interface ComparePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ComparePage({ searchParams }: ComparePageProps) {
  const params = await searchParams;
  const rawSelection = params[COMPARE_QUERY_PARAM];
  const data = await loadComparePage(rawSelection ?? null);

  return (
    <CourseCompare
      catalog={data.catalog}
      initialSelection={data.selection.ids}
      initialCompare={data.compare}
      initialIssues={data.selection.issues}
      catalogAvailable={data.catalogAvailable}
    />
  );
}
