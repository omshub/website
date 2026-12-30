import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { mapSupabaseReviewsToArray } from '@/lib/supabase';
import {
  EMPTY_PUBLIC_REVIEW_PAGE,
  getPublicReviewsPage,
} from '@/lib/supabase/publicReviews';
import { getCoursesDataStatic, getCourseStats } from '@/lib/staticData';
import {
  INDEXABLE_ROBOTS,
  SITE_URL,
  courseUrl,
  pageTitle,
} from '@/lib/siteMetadata';
import { COURSE_COMPARE_QUERY_PARAM } from '@/lib/compareSelection';
import { TCourseId } from '@/lib/types';
import { mapDynamicCoursesDataToCourses } from '@/lib/utilities';
import { CourseSchema, BreadcrumbSchema } from '@/components/StructuredData';
import CourseContent from './_components/CourseContent';
import BrowserCourse from './_components/BrowserCourse';
import { historicalWorkload } from './_components/historicalWorkload';

const PAGE_SIZE = 20;

// Route segment config must remain a statically analyzable literal for Next.js.
export const revalidate = 21600;

interface CoursePageProps {
  params: Promise<{ courseid: string }>;
}

interface CoursePageMetadataProps extends CoursePageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

// Generate dynamic metadata for SEO
export async function generateMetadata({
  params,
  searchParams,
}: CoursePageMetadataProps): Promise<Metadata> {
  const { courseid } = await params;
  const query = searchParams ? await searchParams : {};
  const hasCompareQuery = Object.prototype.hasOwnProperty.call(
    query,
    COURSE_COMPARE_QUERY_PARAM,
  );
  if (process.env.browserCourseData === 'true') {
    return {
      title: courseid,
      alternates: { canonical: courseUrl(encodeURIComponent(courseid)) },
      robots: { index: false, follow: false },
    };
  }
  const courseId = courseid as TCourseId;

  const [allCourseDataDynamic, coursesDataStatic] = await Promise.all([
    getCourseStats(),
    getCoursesDataStatic(),
  ]);
  const allCourseData = mapDynamicCoursesDataToCourses(
    allCourseDataDynamic,
    coursesDataStatic,
  );
  const course = allCourseData[courseId];

  if (!Object.hasOwn(allCourseData, courseId)) {
    const missingTitle = pageTitle('Course Not Found');
    return {
      title: 'Course Not Found',
      description: 'The requested course could not be found.',
      openGraph: {
        type: 'website',
        locale: 'en_US',
        siteName: 'OMSHub',
        title: missingTitle,
        description: 'The requested course could not be found.',
      },
      twitter: {
        card: 'summary_large_image',
        title: missingTitle,
        description: 'The requested course could not be found.',
      },
      robots: { index: false, follow: false },
    };
  }

  const aliases = Array.isArray(course.aliases)
    ? course.aliases.filter((alias) => Boolean(alias))
    : [];
  const aliasLabel = aliases.length > 0 ? ` (${aliases.join(', ')})` : '';
  const title = `${course.courseId}${aliasLabel}: ${course.name} - Reviews & Ratings`;
  const fullTitle = pageTitle(title);
  const description = course.numReviews
    ? `${course.name} (${course.courseId}${aliases.length > 0 ? `, ${aliases.join(', ')}` : ''}) has ${course.numReviews} student reviews.${course.avgDifficulty != null ? ` Average difficulty: ${course.avgDifficulty.toFixed(1)}/5.` : ''}${course.avgWorkload != null ? ` Weekly workload: ${course.avgWorkload.toFixed(1)} hrs/wk.` : ''}${course.avgOverall != null ? ` Overall rating: ${course.avgOverall.toFixed(1)}/5.` : ''} Read student reviews for Georgia Tech OMS courses.`
    : `${course.name} (${course.courseId}${aliases.length > 0 ? `, ${aliases.join(', ')}` : ''}) is a Georgia Tech OMS course. No student reviews yet; be the first to share your experience on OMSHub.`;

  const canonical = courseUrl(courseId);
  const ogImage = `${SITE_URL}/api/og/course/${encodeURIComponent(courseId)}`;

  return {
    title,
    description,
    keywords: [
      course.courseId,
      course.name,
      ...aliases,
      'Georgia Tech',
      'OMSCS',
      'OMSA',
      'OMSCyber',
      'online masters',
      'course reviews',
      'difficulty',
      'workload',
      'student reviews',
    ],
    openGraph: {
      type: 'website',
      locale: 'en_US',
      title: fullTitle,
      description,
      url: canonical,
      siteName: 'OMSHub',
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: `${course.courseId}: ${course.name}`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [ogImage],
    },
    alternates: {
      canonical,
    },
    robots: hasCompareQuery ? { index: false, follow: true } : INDEXABLE_ROBOTS,
  };
}

// Returning [] would still statically generate a preview course on first visit.
export const generateStaticParams =
  process.env.VERCEL_ENV === 'preview' ? undefined : staticCourseParams;

async function staticCourseParams() {
  if (process.env.VERCEL_ENV !== 'production') return [];
  const coursesDataStatic = await getCoursesDataStatic();
  return Object.entries(coursesDataStatic)
    .filter(([, course]) => !course.isDeprecated)
    .map(([courseId]) => ({
      courseid: courseId,
    }));
}

export default async function CoursePage({ params }: CoursePageProps) {
  const { courseid } = await params;
  const courseId = courseid as TCourseId;

  const reviews = getPublicReviewsPage({ courseId, limit: PAGE_SIZE }).catch(
    (error) => {
      console.error('Unable to load public course reviews:', error);
      return EMPTY_PUBLIC_REVIEW_PAGE;
    },
  );
  const workload = historicalWorkload(courseId);
  if (process.env.browserCourseData === 'true') {
    const page = await reviews;
    return (
      <BrowserCourse
        courseId={courseId}
        historicalWorkload={await workload}
        initialReviews={mapSupabaseReviewsToArray(page.reviews)}
        initialHasMore={page.hasMore}
      />
    );
  }

  const [allCourseDataDynamic, coursesDataStatic, reviewPage] =
    await Promise.all([getCourseStats(), getCoursesDataStatic(), reviews]);
  const allCourseData = mapDynamicCoursesDataToCourses(
    allCourseDataDynamic,
    coursesDataStatic,
  );
  const currentCourseData = allCourseData[courseId];

  if (!Object.hasOwn(allCourseData, courseId)) {
    notFound();
  }

  // Convert reviews to array format
  const initialReviews = mapSupabaseReviewsToArray(reviewPage.reviews);
  const totalReviewCount =
    currentCourseData.numReviews || initialReviews.length;
  const initialHasMore = reviewPage.hasMore;

  // Breadcrumb data for structured data
  const courseTitle = currentCourseData.aliases?.length
    ? `${courseId} (${currentCourseData.aliases.join(', ')}): ${currentCourseData.name}`
    : `${courseId}: ${currentCourseData.name}`;
  const breadcrumbs = [
    { name: 'Home', url: SITE_URL },
    { name: 'Courses', url: `${SITE_URL}/course` },
    { name: courseTitle, url: courseUrl(courseId) },
  ];

  return (
    <>
      {/* Schema.org Structured Data for SEO */}
      <CourseSchema course={currentCourseData} reviews={initialReviews} />
      <BreadcrumbSchema items={breadcrumbs} />

      <CourseContent
        courseData={currentCourseData}
        historicalWorkload={await workload}
        initialReviews={initialReviews}
        initialHasMore={initialHasMore}
        totalReviewCount={totalReviewCount}
      />
    </>
  );
}
