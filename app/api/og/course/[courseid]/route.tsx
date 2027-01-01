import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { getCoursesDataStatic } from '@/lib/staticData';
import { SocialCard } from '@/components/SocialCard';

export const runtime = 'edge';

const PUBLIC_OG_CACHE_CONTROL =
  'public, s-maxage=86400, stale-while-revalidate=604800';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ courseid: string }> },
) {
  const { courseid } = await params;

  // Fetch course data
  let courseName = courseid;
  const avgDifficulty = 'N/A';
  const avgWorkload = 'N/A';
  const avgOverall = 'N/A';
  const difficultyLabel = `${avgDifficulty}/5`;
  const workloadLabel = `${avgWorkload} hrs/wk`;
  const ratingLabel = `${avgOverall}/5`;

  try {
    const courses: Record<string, { name: string }> =
      await getCoursesDataStatic();
    const course = courses[courseid];
    if (course) {
      courseName = course.name;
    }
  } catch {
    // Use courseId as name if fetch fails
  }

  return new ImageResponse(
    <SocialCard course>
      <div tw='mb-5 rounded-[30px] border-2 border-[#F5C400]/30 bg-white/10 px-6 py-3 text-[28px] font-semibold text-[#F5C400]'>
        {courseid}
      </div>
      <div tw='mb-[30px] max-w-[900px] text-center text-[48px] font-bold text-white'>
        {courseName}
      </div>
      <div tw='mt-5 flex'>
        {[
          ['DIFFICULTY', difficultyLabel],
          ['WORKLOAD', workloadLabel],
          ['RATING', ratingLabel],
        ].map(([label, value]) => (
          <div
            key={label}
            tw='mx-5 flex flex-col items-center rounded-xl bg-white/10 px-8 py-4'
          >
            <div tw='mb-1 text-[14px] text-[#F5C400]'>{label}</div>
            <div tw='text-[28px] font-bold text-white'>{value}</div>
          </div>
        ))}
      </div>
    </SocialCard>,
    {
      width: 1200,
      height: 630,
      headers: {
        'Cache-Control': PUBLIC_OG_CACHE_CONTROL,
      },
    },
  );
}
