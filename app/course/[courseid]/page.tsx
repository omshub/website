import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { mapSupabaseReviewsToArray } from '@/lib/supabase';
import {
  EMPTY_PUBLIC_REVIEW_PAGE,
  getPublicReviewsPage,
} from '@/lib/supabase/publicReviews';
import { getCoursesDataStatic, getCourseStats } from '@/lib/staticData';
import { TCourseId } from '@/lib/types';
import { mapDynamicCoursesDataToCourses } from '@/lib/utilities';
import { CourseSchema, FAQSchema, BreadcrumbSchema } from '@/components/StructuredData';
import CourseContent from './_components/CourseContent';
import BrowserCourse from './_components/BrowserCourse';

const PAGE_SIZE = 20;

// Route segment config must remain a statically analyzable literal for Next.js.
export const revalidate = 21600;

interface CoursePageProps {
  params: Promise<{ courseid: string }>;
}

// Generate dynamic metadata for SEO
export async function generateMetadata({ params }: CoursePageProps): Promise<Metadata> {
  const { courseid } = await params;
  if (process.env.browserCourseData === 'true') return { title: `${courseid} | OMSHub` };
  const courseId = courseid as TCourseId;

  const [allCourseDataDynamic, coursesDataStatic] = await Promise.all([
    getCourseStats(),
    getCoursesDataStatic(),
  ]);
  const allCourseData = mapDynamicCoursesDataToCourses(
    allCourseDataDynamic,
    coursesDataStatic
  );
  const course = allCourseData[courseId];

  if (!course) {
    return {
      title: 'Course Not Found - OMSHub',
      description: 'The requested course could not be found.',
    };
  }

  const title = `${course.courseId}: ${course.name} - Reviews & Ratings | OMSHub`;
  const description = course.numReviews
    ? `${course.name} (${course.courseId}) has ${course.numReviews} student reviews. Average difficulty: ${course.avgDifficulty?.toFixed(1) || 'N/A'}/5, workload: ${course.avgWorkload?.toFixed(1) || 'N/A'} hrs/wk, rating: ${course.avgOverall?.toFixed(1) || 'N/A'}/5. Read honest reviews from Georgia Tech OMS students.`
    : `${course.name} (${course.courseId}) - Georgia Tech Online Master's course. Be the first to leave a review on OMSHub.`;

  const ogImage = `/api/og/course/${courseId}`;

  return {
    title,
    description,
    keywords: [
      course.courseId,
      course.name,
      ...(course.aliases || []),
      'Georgia Tech',
      'OMSCS',
      'OMSA',
      'OMSCyber',
      'online masters',
      'course reviews',
      'student reviews',
    ],
    openGraph: {
      type: 'website',
      title,
      description,
      url: `https://omshub.org/course/${courseId}`,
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
      title,
      description,
      images: [ogImage],
    },
    alternates: {
      canonical: `https://omshub.org/course/${courseId}`,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
  };
}

export async function generateStaticParams() {
  if (process.env.VERCEL_ENV !== 'production') return [];
  const coursesDataStatic = await getCoursesDataStatic();
  return Object.keys(coursesDataStatic).map((courseId) => ({
    courseid: courseId,
  }));
}

export default async function CoursePage({ params }: CoursePageProps) {
  const { courseid } = await params;
  const courseId = courseid as TCourseId;

  const reviews = getPublicReviewsPage({ courseId, limit: PAGE_SIZE }).catch((error) => {
    console.error('Unable to load public course reviews:', error);
    return EMPTY_PUBLIC_REVIEW_PAGE;
  });
  if (process.env.browserCourseData === 'true') {
    const page = await reviews;
    return (
      <BrowserCourse
        courseId={courseId}
        initialReviews={mapSupabaseReviewsToArray(page.reviews)}
        initialHasMore={page.hasMore}
      />
    );
  }

  const [allCourseDataDynamic, coursesDataStatic, reviewPage] = await Promise.all([
    getCourseStats(),
    getCoursesDataStatic(),
    reviews,
  ]);
  const allCourseData = mapDynamicCoursesDataToCourses(
    allCourseDataDynamic,
    coursesDataStatic
  );
  const currentCourseData = allCourseData[courseId];

  if (!currentCourseData) {
    notFound();
  }

  // Convert reviews to array format
  const initialReviews = mapSupabaseReviewsToArray(reviewPage.reviews);
  const totalReviewCount = currentCourseData.numReviews || initialReviews.length;
  const initialHasMore = reviewPage.hasMore;

  // Breadcrumb data for structured data
  const breadcrumbs = [
    { name: 'Home', url: 'https://omshub.org' },
    { name: 'Courses', url: 'https://omshub.org' },
    { name: `${courseId}: ${currentCourseData.name}`, url: `https://omshub.org/course/${courseId}` },
  ];

  return (
    <>
      {/* Schema.org Structured Data for SEO */}
      <CourseSchema course={currentCourseData} reviews={initialReviews} />
      <FAQSchema course={currentCourseData} />
      <BreadcrumbSchema items={breadcrumbs} />

      <CourseContent
        courseData={currentCourseData}
        initialReviews={initialReviews}
        initialHasMore={initialHasMore}
        totalReviewCount={totalReviewCount}
      />
    </>
  );
}
