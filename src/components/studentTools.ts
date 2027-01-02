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
  workspace: `${scope} tabular-nums print:scheme-light print:[--color-st-canvas:white] print:[--color-st-surface:white] print:[--color-st-ink:black] print:[--color-st-muted:#333]`,
  sectionTitle:
    'm-0 text-balance text-(length:--mantine-h3-font-size) leading-tight font-semibold text-st-ink print:text-[15pt]',
  kicker: 'm-0 text-sm font-semibold text-st-ink',
};
