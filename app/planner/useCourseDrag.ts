import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';

import type { Plan } from './_lib';
import type { DropTarget } from './_lib/placement';

export type MoveDrag = {
  courseId: string;
  ids: ReadonlySet<string>;
  active: boolean;
  target: DropTarget | null;
};

type Options = {
  timeline: RefObject<HTMLDivElement | null>;
  plan: Plan;
  year: string;
  selection: ReadonlySet<string> | null;
  onMove: (
    courseId: string,
    ids: ReadonlySet<string>,
    target: DropTarget,
  ) => void;
  onCancel: (courseId: string) => void;
  onStart: () => void;
};

type PendingClick = {
  pointerId: number;
  courseId: string;
  released: boolean;
};

function sameTarget(a: DropTarget | null, b: DropTarget | null) {
  return a === b || (!!a && !!b && a.term === b.term && a.index === b.index);
}

function pointInViewport(x: number, y: number) {
  return x >= 0 && y >= 0 && x < window.innerWidth && y < window.innerHeight;
}

function targetForPoint(
  container: HTMLElement | null,
  x: number,
  y: number,
  ids: ReadonlySet<string>,
): DropTarget | null {
  if (!container || !pointInViewport(x, y)) return null;
  // A scrolled-out overview cell can geometrically overlap a board lane.
  const cell = document
    .elementFromPoint?.(x, y)
    ?.closest<HTMLElement>('[data-open-term]');
  if (cell?.dataset.openTerm && container.contains(cell))
    return { term: cell.dataset.openTerm, index: 0 };
  const lanes = Array.from(
    container.querySelectorAll<HTMLElement>('[data-term]'),
  );
  const lane = lanes.find((element) => {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return false;
    return (
      x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
    );
  });
  if (!lane) return null;
  const term = lane.dataset.term;
  if (!term) return null;
  const tiles = lane.querySelectorAll<HTMLElement>('[data-course-id]');
  let index = 0;
  for (const tile of tiles) {
    if (ids.has(tile.dataset.courseId ?? '')) continue;
    const rect = tile.getBoundingClientRect();
    if (y > rect.top + rect.height / 2) index += 1;
  }
  return { term, index };
}

export function useCourseDrag({
  timeline,
  plan,
  year,
  selection,
  onMove,
  onCancel,
  onStart,
}: Options) {
  const [drag, setDragState] = useState<MoveDrag | null>(null);
  const dragRef = useRef<MoveDrag | null>(null);
  const pointer = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    x: number;
    y: number;
  } | null>(null);
  const pendingClick = useRef<PendingClick | null>(null);
  const setDrag = useCallback((next: MoveDrag | null) => {
    dragRef.current = next;
    setDragState(next);
  }, []);
  const actions = useRef({ onMove, onCancel, onStart });
  actions.current = { onMove, onCancel, onStart };
  const dragCourseId = drag?.courseId;

  useEffect(() => {
    function onPointerRelease(event: PointerEvent) {
      const pending = pendingClick.current;
      if (!pending || pending.released || event.pointerId !== pending.pointerId)
        return;
      pendingClick.current =
        event.type === 'pointerup' ? { ...pending, released: true } : null;
    }
    window.addEventListener('pointerup', onPointerRelease);
    window.addEventListener('pointercancel', onPointerRelease);
    return () => {
      window.removeEventListener('pointerup', onPointerRelease);
      window.removeEventListener('pointercancel', onPointerRelease);
      pendingClick.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    if (!dragCourseId) return;
    const pointerId = pointer.current?.pointerId;
    let frame: number | undefined;
    const edge = 48;
    const maxStep = 18;
    function matchesPointer(event: PointerEvent) {
      return event.pointerId === pointerId;
    }
    function edgeSpeed(x: number, y: number) {
      if (!pointInViewport(x, y)) return 0;
      if (y < edge)
        return -Math.min(maxStep, Math.ceil(((edge - y) / edge) * maxStep));
      const bottom = window.innerHeight - edge;
      if (y > bottom)
        return Math.min(maxStep, Math.ceil(((y - bottom) / edge) * maxStep));
      return 0;
    }
    function stopFrame() {
      if (frame === undefined) return;
      window.cancelAnimationFrame(frame);
      frame = undefined;
    }
    function syncTarget(x: number, y: number) {
      const current = dragRef.current;
      if (!current?.active) return;
      const nextTarget = targetForPoint(timeline.current, x, y, current.ids);
      if (!sameTarget(current.target, nextTarget)) {
        setDrag({ ...current, target: nextTarget });
      }
    }
    function tick() {
      frame = undefined;
      const current = dragRef.current;
      const activePointer = pointer.current;
      if (!current?.active || !activePointer) return;
      const speed = edgeSpeed(activePointer.x, activePointer.y);
      if (!speed) return;
      const before = window.scrollY;
      window.scrollBy(0, speed);
      if (window.scrollY === before) return;
      syncTarget(activePointer.x, activePointer.y);
      frame = window.requestAnimationFrame(tick);
    }
    function scheduleScroll(x: number, y: number) {
      if (edgeSpeed(x, y) !== 0) {
        if (frame === undefined) frame = window.requestAnimationFrame(tick);
      } else {
        stopFrame();
      }
    }
    function onPointerMove(event: PointerEvent) {
      if (!matchesPointer(event)) return;
      const start = pointer.current;
      const current = dragRef.current;
      if (!start || !current) return;
      const x = event.clientX;
      const y = event.clientY;
      start.x = x;
      start.y = y;
      const distance = Math.hypot(x - start.startX, y - start.startY);
      if (!current.active && distance < 6) return;
      if (current.active && event.cancelable) event.preventDefault();
      const nextTarget = targetForPoint(timeline.current, x, y, current.ids);
      if (!current.active || !sameTarget(current.target, nextTarget)) {
        setDrag({ ...current, active: true, target: nextTarget });
      }
      scheduleScroll(x, y);
    }
    function release() {
      stopFrame();
      pointer.current = null;
      setDrag(null);
    }
    function finish(event: PointerEvent) {
      if (!matchesPointer(event)) return;
      const current = dragRef.current;
      if (!current) return;
      if (!current.active) {
        release();
        return;
      }
      if (event.type === 'pointerup') {
        pendingClick.current = {
          pointerId: event.pointerId,
          courseId: current.courseId,
          released: true,
        };
      } else if (pendingClick.current?.pointerId === event.pointerId) {
        pendingClick.current = null;
      }
      release();
      if (event.type === 'pointerup') {
        const finalTarget = targetForPoint(
          timeline.current,
          event.clientX,
          event.clientY,
          current.ids,
        );
        if (finalTarget)
          actions.current.onMove(current.courseId, current.ids, finalTarget);
        else actions.current.onCancel(current.courseId);
      } else {
        actions.current.onCancel(current.courseId);
      }
    }
    function cancelActive() {
      const current = dragRef.current;
      const activePointer = pointer.current;
      if (!current) return;
      if (activePointer) {
        pendingClick.current = {
          pointerId: activePointer.pointerId,
          courseId: current.courseId,
          released: false,
        };
      }
      release();
      if (current.active) actions.current.onCancel(current.courseId);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (!dragRef.current) return;
      event.preventDefault();
      event.stopPropagation();
      cancelActive();
    }
    function onSecondPointer(event: PointerEvent) {
      if (matchesPointer(event)) return;
      event.preventDefault();
      cancelActive();
    }
    function onScroll() {
      const point = pointer.current;
      if (point) syncTarget(point.x, point.y);
    }
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('pointerdown', onSecondPointer, true);
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', cancelActive);
    return () => {
      stopFrame();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('pointerdown', onSecondPointer, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('blur', cancelActive);
    };
  }, [dragCourseId, setDrag, timeline]);

  useLayoutEffect(() => {
    if (!dragRef.current) return;
    const active = pointer.current;
    if (active) {
      pendingClick.current = {
        pointerId: active.pointerId,
        courseId: dragRef.current.courseId,
        released: false,
      };
    }
    pointer.current = null;
    setDrag(null);
  }, [plan, year, selection, setDrag]);

  function startPointer(
    event: ReactPointerEvent<HTMLButtonElement>,
    courseId: string,
  ) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.defaultPrevented || dragRef.current) return;
    pendingClick.current = null;
    actions.current.onStart();
    pointer.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setDrag({
      courseId,
      ids: selection ?? new Set([courseId]),
      active: false,
      target: null,
    });
  }

  function gripClick(
    courseId: string,
    select: (id: string) => void,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) {
    if (event.detail > 0) {
      const pending = pendingClick.current;
      const clickPointerId = (
        event.nativeEvent as MouseEvent & { pointerId?: number }
      ).pointerId;
      if (
        pending?.released &&
        pending.courseId === courseId &&
        (clickPointerId == null || clickPointerId === pending.pointerId)
      ) {
        pendingClick.current = null;
        return;
      }
    }
    select(courseId);
  }

  return {
    drag,
    dragging: drag?.active ? drag : null,
    startPointer,
    gripClick,
  };
}
