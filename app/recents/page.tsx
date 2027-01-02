import type { Metadata } from 'next';
import { getCoursesDataStatic } from '@/lib/staticData';
import { buildPageMetadata } from '@/lib/siteMetadata';
import PageLayout from '../_components/PageLayout';
import RecentsContent from './_components/RecentsContent';
import BrowserRecents from './_components/BrowserRecents';
import { mapSupabaseReviewsToArray } from '@/lib/supabase/mappers';
import {
  EMPTY_PUBLIC_REVIEW_PAGE,
  getPublicReviewsPage,
} from '@/lib/supabase/publicReviews';

const PAGE_SIZE = 20;

export const metadata: Metadata = buildPageMetadata({
  title: 'Recent Reviews',
  description:
    'Read the latest Georgia Tech OMS course reviews and student ratings from the OMSHub community.',
  path: '/recents',
});

// Route segment config must remain a statically analyzable literal for Next.js.
export const revalidate = 21600;

export default async function RecentsPage() {
  const [reviewPage, coursesDataStatic] = await Promise.all([
    getPublicReviewsPage({ limit: PAGE_SIZE }).catch((error) => {
      console.error('Unable to load recent public reviews:', error);
      return EMPTY_PUBLIC_REVIEW_PAGE;
    }),
    process.env.browserCourseData === 'true' ? null : getCoursesDataStatic(),
  ]);

  const reviews = {
    initialReviews: mapSupabaseReviewsToArray(reviewPage.reviews),
    initialHasMore: reviewPage.hasMore,
  };
  return (
    <PageLayout
      badge='Community Reviews'
      title='Recent Reviews'
      description='The latest course reviews from the Georgia Tech OMS community'
    >
      {coursesDataStatic ? (
        <RecentsContent {...reviews} coursesDataStatic={coursesDataStatic} />
      ) : (
        <BrowserRecents {...reviews} />
      )}
    </PageLayout>
  );
}
