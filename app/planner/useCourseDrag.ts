import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';

export type DropTarget = { term: string; index: number };

export type MoveDrag = {
  courseId: string;
  active: boolean;
  target: DropTarget | null;
};

type Options = {
  timeline: RefObject<HTMLDivElement | null>;
  onMove: (courseId: string, target: DropTarget) => void;
  onCancel: (courseId: string) => void;
  onStart: () => void;
};

function sameTarget(a: DropTarget | null, b: DropTarget | null) {
  return a === b || (!!a && !!b && a.term === b.term && a.index === b.index);
}

function targetForPoint(
  container: HTMLElement | null,
  x: number,
  y: number,
  courseId: string,
): DropTarget | null {
  if (!container) return null;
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
  const tiles = Array.from(
    lane.querySelectorAll<HTMLElement>('[data-course-id]'),
  ).filter((element) => element.dataset.courseId !== courseId);
  let index = 0;
  for (const tile of tiles) {
    const rect = tile.getBoundingClientRect();
    if (y > rect.top + rect.height / 2) index += 1;
  }
  return { term, index };
}

export function useCourseDrag({
  timeline,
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
  const suppressed = useRef(false);
  const setDrag = useCallback((next: MoveDrag | null) => {
    dragRef.current = next;
    setDragState(next);
  }, []);
  const actions = useRef({ onMove, onCancel, onStart });
  actions.current = { onMove, onCancel, onStart };
  const dragCourseId = drag?.courseId;

  useEffect(() => {
    if (!dragCourseId) return;
    const pointerId = pointer.current?.pointerId;
    let frame: number | undefined;
    const edge = 48;
    const maxStep = 18;
    function matchesPointer(event: PointerEvent) {
      return event.pointerId === pointerId;
    }
    function edgeSpeed(y: number) {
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
    function suppressClickBriefly() {
      suppressed.current = true;
      window.setTimeout(() => {
        suppressed.current = false;
      }, 0);
    }
    function syncTarget(x: number, y: number) {
      const current = dragRef.current;
      if (!current?.active) return;
      const nextTarget = targetForPoint(
        timeline.current,
        x,
        y,
        current.courseId,
      );
      if (!sameTarget(current.target, nextTarget)) {
        setDrag({ ...current, target: nextTarget });
      }
    }
    function tick() {
      frame = undefined;
      const current = dragRef.current;
      const activePointer = pointer.current;
      if (!current?.active || !activePointer) return;
      const speed = edgeSpeed(activePointer.y);
      if (!speed) return;
      const before = window.scrollY;
      window.scrollBy(0, speed);
      if (window.scrollY === before) return;
      syncTarget(activePointer.x, activePointer.y);
      frame = window.requestAnimationFrame(tick);
    }
    function scheduleScroll(y: number) {
      if (edgeSpeed(y) !== 0) {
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
      const nextTarget = targetForPoint(
        timeline.current,
        x,
        y,
        current.courseId,
      );
      if (!current.active || !sameTarget(current.target, nextTarget)) {
        setDrag({ ...current, active: true, target: nextTarget });
      }
      scheduleScroll(y);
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
      suppressClickBriefly();
      release();
      if (event.type === 'pointerup') {
        const finalTarget = targetForPoint(
          timeline.current,
          event.clientX,
          event.clientY,
          current.courseId,
        );
        if (finalTarget) actions.current.onMove(current.courseId, finalTarget);
        else actions.current.onCancel(current.courseId);
      } else {
        actions.current.onCancel(current.courseId);
      }
    }
    function cancelActive() {
      const current = dragRef.current;
      if (!current) return;
      if (current.active) suppressClickBriefly();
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
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', cancelActive);
    return () => {
      stopFrame();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', cancelActive);
    };
  }, [dragCourseId, setDrag, timeline]);

  function startPointer(
    event: ReactPointerEvent<HTMLButtonElement>,
    courseId: string,
  ) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (dragRef.current) return;
    actions.current.onStart();
    suppressed.current = false;
    pointer.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setDrag({ courseId, active: false, target: null });
  }

  function gripClick(courseId: string, select: (id: string) => void) {
    if (suppressed.current) {
      suppressed.current = false;
      return;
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
