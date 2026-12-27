import { getCoursesDataStatic, getCourseStats, getGlobalStats } from '@/lib/staticData';
import { mapDynamicCoursesDataToCourses } from '@/lib/utilities';
import { getCourseTableRows, getHeroStats } from './_components/courseTableRows';
import BrowserCourseList from './_components/BrowserCourseList';
import HeroSection from './_components/HeroSection';
import LazyCoursesTable from './_components/LazyCoursesTable';
import AuthErrorNotification from './_components/AuthErrorNotification';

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
    return <>{notification}<BrowserCourseList home /></>;
  }

  const [coursesDataDynamic, coursesDataStatic, globalStats] = await Promise.all([
    getCourseStats(),
    getCoursesDataStatic(),
    getGlobalStats(),
  ]);
  const coursesData = mapDynamicCoursesDataToCourses(
    coursesDataDynamic,
    coursesDataStatic
  );

  const coursesArray = getCourseTableRows(coursesData);
  return (
    <>
      {notification}
      <HeroSection stats={getHeroStats(coursesArray, globalStats?.hoursSuffered)} />

      <LazyCoursesTable rows={coursesArray} />
    </>
  );
}
