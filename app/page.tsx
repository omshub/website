import type { Metadata } from 'next';
import { Container } from '@mantine/core';
import {
  getCoursesDataStatic,
  getCourseStats,
  getGlobalStats,
} from '@/lib/staticData';
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_SITE_TITLE,
  INDEXABLE_ROBOTS,
  SITE_URL,
} from '@/lib/siteMetadata';
import { mapDynamicCoursesDataToCourses } from '@/lib/utilities';
import {
  getCourseTableRows,
  getHeroStats,
} from './_components/courseTableRows';
import {
  coursePrograms,
  courseSpecializations,
} from './_components/coursePrograms';
import BrowserCourseList from './_components/BrowserCourseList';
import HeroSection from './_components/HeroSection';
import CoursesTable from './_components/CoursesTable';
import AuthErrorNotification from './_components/AuthErrorNotification';

const HOME_DESCRIPTION =
  "Read student reviews, ratings, difficulty, and weekly workload for Georgia Tech Online Master's courses in OMSCS, OMSA, and OMSCY.";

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
  const notification = error && (
    <AuthErrorNotification
      error={error}
      errorDescription={error_description}
      reason={reason}
      message={message}
    />
  );
  if (process.env.browserCourseData === 'true') {
    return (
      <>
        {notification}
        <BrowserCourseList
          home
          coursePrograms={coursePrograms}
          specializations={courseSpecializations}
        />
      </>
    );
  }

  const [coursesDataDynamic, coursesDataStatic, globalStats] =
    await Promise.all([
      getCourseStats(),
      getCoursesDataStatic(),
      getGlobalStats(),
    ]);
  const coursesData = mapDynamicCoursesDataToCourses(
    coursesDataDynamic,
    coursesDataStatic,
  );

  const coursesArray = getCourseTableRows(coursesData);
  return (
    <>
      {notification}
      <HeroSection
        stats={getHeroStats(coursesArray, globalStats?.hoursSuffered)}
      />

      <Container size='xl' py='xl'>
        <CoursesTable
          rows={coursesArray}
          coursePrograms={coursePrograms}
          specializations={courseSpecializations}
        />
      </Container>
    </>
  );
}
