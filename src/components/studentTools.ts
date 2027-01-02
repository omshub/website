const frame =
  'box-border w-full max-w-none px-[max(clamp(1rem,3vw,2rem),(100%-73rem)/2)]';
const scope = [
  'bg-st-canvas text-st-ink',
  '[&_:where(a,button,input,select,textarea,summary,[tabindex])]:scroll-mt-20',
  '[&_:focus-visible]:outline-3 [&_:focus-visible]:outline-st-focus [&_:focus-visible]:outline-offset-3',
].join(' ');

export const studentTools = {
  frame,
  scope,
  workspace: `${scope} ${frame} pt-[clamp(1.5rem,3vw,2.25rem)] pb-16 leading-normal tabular-nums print:p-0 print:[--color-st-canvas:white] print:[--color-st-ink:black] print:[--color-st-muted:#333]`,
  title:
    'm-0 text-balance font-st-serif text-[clamp(2.125rem,1.7rem+1.5vw,2.875rem)] leading-[1.12] font-normal tracking-tight text-st-ink print:text-[22pt]',
  subtitle:
    'm-0 mt-2 max-w-[66ch] text-base leading-[1.55] text-pretty text-st-muted',
  sectionTitle:
    'm-0 text-balance text-[clamp(1.25rem,1.125rem+0.5vw,1.5rem)] leading-tight font-[650] tracking-[-0.015em] text-st-ink print:text-[15pt]',
  kicker: 'm-0 text-xs font-semibold tracking-[0.09em] text-st-brand uppercase',
};
