import type { ReactNode } from 'react';

// ImageResponse renders its own Tailwind subset through tw, outside the browser.
export function SocialCard({
  children,
  course = false,
}: {
  children: ReactNode;
  course?: boolean;
}) {
  return (
    <div tw='relative flex h-full w-full flex-col items-center justify-center bg-[#003057]'>
      <div tw='absolute top-0 left-0 flex'>
        <svg width='1200' height='630'>
          <defs>
            <pattern
              id='dots'
              width='100'
              height='100'
              patternUnits='userSpaceOnUse'
            >
              <circle cx='25' cy='25' r='2' fill='#004080' />
              <circle cx='75' cy='75' r='2' fill='#004080' />
            </pattern>
          </defs>
          <rect width='1200' height='630' fill='url(#dots)' />
        </svg>
      </div>
      <div
        tw={
          course
            ? 'mb-5 rounded-lg bg-[#F5C400] px-5 py-2 text-[24px] font-bold text-[#003057]'
            : 'mb-[30px] rounded-xl bg-[#B3A369] px-10 py-4 text-[48px] font-bold tracking-[-1px] text-[#003057]'
        }
      >
        OMSHub
      </div>
      {children}
      <div
        tw={
          course
            ? 'absolute bottom-[30px] text-[16px] text-white/60'
            : 'absolute bottom-[30px] text-[18px] text-white/60'
        }
      >
        {course ? 'Read student reviews at omshub.org' : 'omshub.org'}
      </div>
    </div>
  );
}
