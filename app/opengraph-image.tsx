import { ImageResponse } from 'next/og';
import { SocialCard } from '@/components/SocialCard';

export const alt = 'OMSHub - Georgia Tech OMS Course Reviews';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image() {
  return new ImageResponse(
    <SocialCard>
      <div tw='mb-5 text-center text-[56px] font-bold text-white'>
        Georgia Tech OMS
      </div>
      <div tw='mb-10 text-center text-[56px] font-bold text-[#B3A369]'>
        Course Reviews
      </div>
      <div tw='max-w-[700px] text-center text-[24px] text-white/80'>
        Community-driven reviews for OMSCS, OMSA, and OMSCyber programs
      </div>
      <div tw='mt-10 flex'>
        {['50+ Courses', '5000+ Reviews', 'Student Community'].map((label) => (
          <div
            key={label}
            tw='mx-[10px] rounded-[30px] border-2 border-[#B3A369]/40 bg-[#B3A369]/20 px-6 py-3 text-[18px] font-semibold text-[#B3A369]'
          >
            {label}
          </div>
        ))}
      </div>
    </SocialCard>,
    size,
  );
}
