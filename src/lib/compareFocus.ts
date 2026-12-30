export const COMPARE_FOCUS_CLEARANCE = 12;

interface FocusRect {
  top: number;
  bottom: number;
  width: number;
  height: number;
}

/**
 * Minimal scroll delta needed to show the trigger below the sticky header.
 * Returns 0 when the element is already fully visible.
 */
export function getMinimalFocusScrollDelta(
  rect: Pick<FocusRect, 'top' | 'bottom' | 'width' | 'height'>,
  stickyHeaderBottom: number,
  viewportHeight: number,
): number {
  if (rect.width <= 0 && rect.height <= 0) return 0;
  const topLimit = Math.max(0, stickyHeaderBottom) + COMPARE_FOCUS_CLEARANCE;
  const bottomLimit = viewportHeight - COMPARE_FOCUS_CLEARANCE;
  if (rect.top < topLimit) return rect.top - topLimit;
  if (rect.bottom > bottomLimit) return rect.bottom - bottomLimit;
  return 0;
}

export function findStickyHeader(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const headers = Array.from(document.querySelectorAll<HTMLElement>('header'));
  return (
    headers.find((header) => {
      const style = window.getComputedStyle(header);
      return style.position === 'sticky' || style.position === 'fixed';
    }) ?? null
  );
}

/** Focus without browser auto-scroll, then reveal below the sticky header only if needed. */
export function focusCompareTrigger(
  trigger: HTMLElement | null,
  header: HTMLElement | null = findStickyHeader(),
): void {
  if (!trigger) return;
  trigger.focus({ preventScroll: true });
  if (typeof window === 'undefined') return;
  const headerBottom = header
    ? Math.max(0, header.getBoundingClientRect().bottom)
    : 0;
  const delta = getMinimalFocusScrollDelta(
    trigger.getBoundingClientRect(),
    headerBottom,
    window.innerHeight,
  );
  if (delta !== 0) window.scrollBy(0, delta);
}
