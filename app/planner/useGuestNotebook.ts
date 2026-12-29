import { useCallback, useEffect, useRef, useState } from 'react';
import type { Plan } from './_lib';
import {
  addCopy,
  guestKey,
  openSession,
  reopenLocal,
  save,
  type Session,
} from './storage';

export interface GuestNotebook {
  session: Session | null;
  saving: boolean;
  generation: number;
  activate: () => void;
  copy: (plan: Plan) => void;
  write: (book: Session['book'], repair?: boolean) => void;
  reload: () => void;
}

export function useGuestNotebook(): GuestNotebook {
  const [session, setSession] = useState<Session | null>(null);
  const [saving, setSaving] = useState(false);
  const [generation, setGeneration] = useState(0);
  const current = useRef<Session | null>(null);
  const pending = useRef(0);

  const activate = useCallback(() => {
    if (!current.current) {
      current.current = openSession();
      setSession(current.current);
    }
  }, []);

  function write(book: Session['book'], repair = false) {
    const previous = current.current ?? openSession();
    current.current = { ...previous, book };
    const flush = () => {
      const latest = current.current;
      if (!latest) return;
      const result = save(
        repair ? { ...latest, status: 'ready' } : latest,
        latest.book,
      );
      current.current = result;
      setSession(result);
    };
    if (!navigator.locks) {
      flush();
      return;
    }
    // Serialize the read/compare/write across tabs, coalescing rapid edits.
    setSession(current.current);
    setSaving(true);
    const sequence = ++pending.current;
    void navigator.locks
      .request(guestKey, () => {
        if (sequence === pending.current) flush();
      })
      .catch(() => {
        if (sequence === pending.current && current.current) {
          current.current = { ...current.current, status: 'unavailable' };
          setSession(current.current);
        }
      })
      .finally(() => {
        if (sequence === pending.current) setSaving(false);
      });
  }

  function reload() {
    try {
      current.current = reopenLocal();
      setSession(current.current);
      setGeneration((value) => value + 1);
    } catch {
      if (current.current) {
        current.current = { ...current.current, status: 'unavailable' };
        setSession(current.current);
      }
    }
  }

  useEffect(() => {
    function changed(event: StorageEvent) {
      const latest = current.current;
      if (!latest || (event.key !== guestKey && event.key !== null)) return;
      if (event.key && event.newValue === latest.original) return;
      current.current = { ...latest, status: 'changed' };
      setSession(current.current);
    }
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);

  function copy(plan: Plan) {
    const source = current.current ?? openSession();
    current.current = source;
    write(addCopy(source.book, plan));
  }

  return { session, saving, generation, activate, write, reload, copy };
}
