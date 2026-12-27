import type { Metadata } from 'next';
import { getCoursesDataStatic, getCourseStats, getGlobalStats } from '@/lib/staticData';
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_SITE_TITLE,
  INDEXABLE_ROBOTS,
  SITE_URL,
} from '@/lib/siteMetadata';
import { mapDynamicCoursesDataToCourses } from '@/lib/utilities';
import { getCourseTableRows } from './_components/courseTableRows';
import HeroSection from './_components/HeroSection';
import CoursesTable from './_components/CoursesTable';
import AuthErrorNotification from './_components/AuthErrorNotification';

const HOME_DESCRIPTION =
  "Read student reviews, ratings, difficulty, and weekly workload for Georgia Tech Online Master's courses in OMSCS, OMSA, and OMSCyber.";

export const metadata: Metadata = {
  title: { absolute: DEFAULT_SITE_TITLE },
  description: HOME_DESCRIPTION,
  alternates: { canonical: SITE_URL },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    siteName: 'OMSHub',
    title: DEFAULT_SITE_TITLE,
    description: HOME_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: DEFAULT_SITE_TITLE,
    description: HOME_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE.url],
  },
  robots: INDEXABLE_ROBOTS,
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    error_description?: string;
    reason?: string;
    message?: string;
  }>;
}) {
  const { error, error_description, reason, message } = await searchParams;
  const [coursesDataDynamic, coursesDataStatic, globalStats] = await Promise.all([
    getCourseStats(),
    getCoursesDataStatic(),
    getGlobalStats(),
  ]);
  const coursesData = mapDynamicCoursesDataToCourses(
    coursesDataDynamic,
    coursesDataStatic
  );

  // Calculate stats on server
  const coursesArray = getCourseTableRows(coursesData);
  const stats = {
    totalCourses: coursesArray.length,
    totalReviews: coursesArray.reduce(
      (sum, course) => sum + (course.numReviews || 0),
      0
    ),
    // Use global stats for hoursSuffered (accounts for semester weeks), fallback to simple calculation
    hoursSuffered: globalStats?.hoursSuffered ?? Math.round(
      coursesArray.reduce(
        (sum, course) => sum + ((course.avgWorkload || 0) * (course.numReviews || 0)),
        0
      )
    ),
  };

  return (
    <>
      {error && (
        <AuthErrorNotification
          error={error}
          errorDescription={error_description}
          reason={reason}
          message={message}
        />
      )}
      {/* Hero renders immediately on server - no JS required */}
      <HeroSection stats={stats} />

      <CoursesTable rows={coursesArray} />
    </>
  );
}
