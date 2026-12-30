import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { loadLegacyCompareSelection } from '@/lib/compareDataServer';
import {
  COMPARE_QUERY_PARAM,
  buildCourseComparePath,
} from '@/lib/compareSelection';

export const metadata: Metadata = {
  title: 'Compare Courses',
  robots: {
    index: false,
    follow: true,
  },
};

interface ComparePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Redirect legacy comparison links into the inline course-page experience. */
export default async function ComparePage({ searchParams }: ComparePageProps) {
  const params = await searchParams;
  const selection = await loadLegacyCompareSelection(
    params[COMPARE_QUERY_PARAM] ?? null,
  );

  if (!selection || selection.ids.length === 0) redirect('/course');
  redirect(buildCourseComparePath(selection.ids[0], selection.ids));
}
