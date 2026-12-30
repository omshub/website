interface RobotsChange {
  element: HTMLMetaElement;
  previous: string;
  written: string;
}

export interface CourseCompareRobotsHandle {
  /** Undo only our own tightening on the same active route. */
  restore(): void;
  /** Forget recorded changes on unmount; never turn restrictive metadata indexable. */
  discard(): void;
}

/**
 * Tighten existing robots/googlebot metadata when comparison opens. Existing
 * restrictive directives are authoritative and stay untouched; existing
 * indexable values are remembered only so an explicit close on the same route
 * can restore their original content. Tags are never created or rewritten on
 * an ordinary mount.
 */
function tightenRobotsContent(content: string): string | null {
  const tokens = content
    .split(',')
    .map((token) => token.trim())
    .filter(Boolean);
  if (tokens.length === 0) return null;

  const lower = tokens.map((token) => token.toLowerCase());
  if (lower.some((token) => token === 'noindex' || token === 'none')) {
    return null;
  }

  let changed = false;
  const next: string[] = [];
  for (const token of tokens) {
    const directive = token.toLowerCase();
    if (directive === 'index' || directive === 'all') {
      next.push('noindex');
      if (directive === 'all') next.push('follow');
      changed = true;
    } else {
      next.push(token);
    }
  }
  if (!changed) next.unshift('noindex');
  return next.join(', ');
}

export function tightenCourseCompareRobots(): CourseCompareRobotsHandle {
  if (typeof document === 'undefined') {
    return { restore() {}, discard() {} };
  }

  const changes: RobotsChange[] = [];
  const tightenExisting = (name: 'robots' | 'googlebot') => {
    const metas = Array.from(
      document.querySelectorAll<HTMLMetaElement>(`meta[name="${name}"]`),
    );
    for (const meta of metas) {
      const next = tightenRobotsContent(meta.content);
      if (next === null || next === meta.content) continue;
      changes.push({
        element: meta,
        previous: meta.content,
        written: next,
      });
      meta.content = next;
    }
  };

  tightenExisting('robots');
  tightenExisting('googlebot');

  return {
    restore() {
      for (const change of [...changes].reverse()) {
        if (
          change.element.isConnected &&
          change.element.content === change.written
        ) {
          change.element.content = change.previous;
        }
      }
      changes.length = 0;
    },
    discard() {
      changes.length = 0;
    },
  };
}
