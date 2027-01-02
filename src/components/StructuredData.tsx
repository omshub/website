import { Course, Review } from '@/lib/types';
import { SOCIAL_LINKS } from '@/lib/socialLinks';
import { SITE_URL, courseUrl } from '@/lib/siteMetadata';

function serializeJsonLd(schema: unknown): string {
  return JSON.stringify(schema)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function JsonLd({ schema }: { schema: unknown }) {
  return (
    <script
      type='application/ld+json'
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
    />
  );
}

interface CourseSchemaProps {
  course: Course;
  reviews?: Review[];
}

// Course schema for the review page, with official links kept as sameAs.
export function CourseSchema({ course, reviews = [] }: CourseSchemaProps) {
  const reviewCount = course.numReviews || 0;
  const aliases = Array.isArray(course.aliases)
    ? course.aliases.filter(Boolean)
    : [];
  const facts = [
    reviewCount > 0
      ? `Based on ${reviewCount} student reviews.`
      : 'No student reviews yet.',
    course.avgDifficulty != null
      ? `Average difficulty: ${course.avgDifficulty.toFixed(1)}/5.`
      : null,
    course.avgWorkload != null
      ? `Weekly workload: ${course.avgWorkload.toFixed(1)} hrs/wk.`
      : null,
    course.avgOverall != null && reviewCount > 0
      ? `Overall rating: ${course.avgOverall.toFixed(1)}/5.`
      : null,
  ].filter(Boolean);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: course.name,
    description: `${course.name} (${course.courseId}) is a Georgia Tech OMS course. ${facts.join(' ')} Read student reviews on OMSHub.`,
    provider: {
      '@type': 'Organization',
      name: 'Georgia Institute of Technology',
      sameAs: 'https://www.gatech.edu',
    },
    courseCode: course.courseId,
    url: courseUrl(course.courseId),
    ...(course.url && { sameAs: course.url }),
    ...(aliases.length > 0 && { alternateName: aliases }),
    ...(course.avgOverall != null &&
      course.avgOverall > 0 &&
      reviewCount > 0 && {
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: course.avgOverall.toFixed(1),
          bestRating: '5',
          worstRating: '1',
          ratingCount: reviewCount,
          reviewCount,
        },
      }),
    ...(reviews.length > 0 && {
      review: reviews.slice(0, 5).map((review) => {
        const publishedAt = Number.isFinite(review.created)
          ? new Date(review.created).toISOString().split('T')[0]
          : null;
        return {
          '@type': 'Review',
          reviewRating: {
            '@type': 'Rating',
            ratingValue: review.overall,
            bestRating: '5',
            worstRating: '1',
          },
          author: {
            '@type': 'Person',
            name: 'Anonymous Student',
          },
          ...(publishedAt && { datePublished: publishedAt }),
          reviewBody:
            review.body.substring(0, 500) +
            (review.body.length > 500 ? '...' : ''),
        };
      }),
    }),
    teaches: course.name,
    educationalLevel: 'Graduate',
    ...(course.isFoundational && {
      coursePrerequisites: 'Admission to Georgia Tech OMS program',
    }),
  };

  return <JsonLd schema={schema} />;
}

// Organization schema for the website.
export function OrganizationSchema() {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'OMSHub',
    description:
      "Community-driven course reviews for Georgia Tech Online Master's programs (OMSCS, OMSA, OMSCY)",
    url: SITE_URL,
    logo: `${SITE_URL}/logo.png`,
    sameAs: [
      SOCIAL_LINKS.github,
      SOCIAL_LINKS.discord,
      SOCIAL_LINKS.reddit,
      SOCIAL_LINKS.slack,
    ],
    foundingDate: '2024',
    slogan: 'By students, for students',
  };

  return <JsonLd schema={schema} />;
}

// Website schema. No search action is advertised because the home page has no
// crawlable query handler for site search.
export function WebsiteSchema() {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'OMSHub',
    url: SITE_URL,
    description:
      'Georgia Tech OMS Course Reviews - Community-driven ratings and reviews',
  };

  return <JsonLd schema={schema} />;
}

// Breadcrumb schema for navigation.
interface BreadcrumbSchemaProps {
  items: { name: string; url: string }[];
}

export function BreadcrumbSchema({ items }: BreadcrumbSchemaProps) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };

  return <JsonLd schema={schema} />;
}
