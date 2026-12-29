import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { getTermLabel } from '../schedule/_lib/semesters';
import { place, type DropTarget } from './_lib/placement';
import type { Plan } from './_lib';
import { catalog } from './storage';
import { useCourseDrag, type MoveDrag } from './useCourseDrag';

export type Placement = {
  timeline: RefObject<HTMLDivElement | null>;
  selection: ReadonlySet<string> | null;
  choosing: HTMLButtonElement | null;
  setChoosing: (trigger: HTMLButtonElement | null) => void;
  clear: () => void;
  exit: () => void;
  toggle: (id: string) => void;
  grip: (id: string) => {
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
    onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  };
  commit: (id: string, ids: ReadonlySet<string>, target: DropTarget) => void;
  drag: MoveDrag | null;
  dragging: MoveDrag | null;
  notice: string;
  setNotice: (message: string) => void;
};

export function usePlacement(
  plan: Plan,
  year: string,
  change: (plan: Plan, message: string) => void,
  compare: (id: string) => void,
  onPlaced: (year: string) => void,
) {
  const [picks, setPicks] = useState<{
    plan: Plan;
    ids: ReadonlySet<string>;
  } | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const selection = picks?.plan === plan ? picks.ids : null;
  const [choosing, setChoosing] = useState<HTMLButtonElement | null>(null);
  const [notice, setNotice] = useState('');
  const [focusCourse, setFocusCourse] = useState('');
  const origin = useRef<HTMLButtonElement | null>(null);
  const timeline = useRef<HTMLDivElement>(null);

  function clear() {
    setPicks(null);
    setChoosing(null);
    setNotice('');
  }
  if (picks && !selection) clear();

  const { drag, dragging, startPointer, gripClick } = useCourseDrag({
    timeline,
    plan,
    year,
    selection,
    onMove: commit,
    onStart: () => setNotice(''),
    onCancel: () => {
      setNotice('Move cancelled.');
      origin.current?.focus({ preventScroll: true });
    },
  });
  const dragActive = !!drag;

  useEffect(() => {
    if (!selection || choosing || dragActive) return;
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (
        event
          .composedPath()
          .some(
            (node) =>
              node instanceof Element && node.getAttribute('role') === 'dialog',
          )
      )
        return;
      clear();
      opener.current?.focus();
    }
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [selection, choosing, dragActive]);

  useEffect(() => {
    window.addEventListener('pagehide', clear);
    return () => window.removeEventListener('pagehide', clear);
  }, []);

  useEffect(() => {
    if (!focusCourse) return;
    document.getElementById(`move-${focusCourse}`)?.focus();
    setFocusCourse('');
  }, [focusCourse]);

  function toggle(id: string) {
    const ids = new Set(selection);
    if (!ids.delete(id)) ids.add(id);
    setPicks({ plan, ids });
    setNotice('');
  }

  function commit(id: string, ids: ReadonlySet<string>, target: DropTarget) {
    const next = place(plan, ids, target, year);
    const label = getTermLabel(target.term);
    const code = catalog[id].code;
    if (next === plan) {
      setNotice(
        selection
          ? `No change in ${label}.`
          : `No change: ${code} stays in ${label}.`,
      );
      origin.current?.focus({ preventScroll: true });
      return;
    }
    const within = plan.items.some(
      (item) => item.courseId === id && item.term === target.term,
    );
    clear();
    onPlaced(target.term.slice(0, 4));
    setFocusCourse(id);
    change(
      next,
      selection
        ? `Placed ${ids.size === 1 ? code : `${ids.size} courses`} in ${label}, starting at position ${target.index + 1}.`
        : `Moved ${code} ${within ? 'within' : 'to'} ${label}.`,
    );
  }

  function grip(id: string) {
    return {
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (event.defaultPrevented || drag) return;
        origin.current = event.currentTarget;
        startPointer(event, id);
      },
      onClick(event: MouseEvent<HTMLButtonElement>) {
        gripClick(
          id,
          selection ? () => setChoosing(event.currentTarget) : compare,
          event,
        );
      },
    };
  }

  return {
    timeline,
    selection,
    choosing,
    setChoosing,
    clear,
    toggle,
    grip,
    commit,
    start: (button: HTMLButtonElement) => {
      opener.current = button;
      setNotice('');
      setPicks({ plan, ids: new Set() });
    },
    exit: () => {
      clear();
      opener.current?.focus();
    },
    drag,
    dragging,
    notice,
    setNotice,
  };
}
