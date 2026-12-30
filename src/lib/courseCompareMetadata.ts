const NORMAL_ROBOTS = 'index, follow';
const COMPARE_ROBOTS = 'noindex, follow';
const NORMAL_GOOGLEBOT =
  'index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1';
const COMPARE_GOOGLEBOT = 'noindex, follow';

function setContent(
  meta: HTMLMetaElement,
  content: string,
  changes: Array<{
    element: HTMLMetaElement;
    previous: string;
    written: string;
  }>,
): void {
  if (meta.content === content) return;
  changes.push({ element: meta, previous: meta.content, written: content });
  meta.content = content;
}

/**
 * Mirror the course page's SSR robots metadata when comparison visibility
 * changes on the client. Other head metadata (title, canonical, description,
 * Open Graph) is left untouched.
 */
export function applyCourseCompareRobots(compareOpen: boolean): () => void {
  if (typeof document === 'undefined') return () => {};
  const changes: Array<{
    element: HTMLMetaElement;
    previous: string;
    written: string;
  }> = [];
  let createdRobots: HTMLMetaElement | null = null;
  let createdGooglebot: HTMLMetaElement | null = null;

  const robots = Array.from(
    document.head.querySelectorAll<HTMLMetaElement>('meta[name="robots"]'),
  );
  if (robots.length === 0) {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = compareOpen ? COMPARE_ROBOTS : NORMAL_ROBOTS;
    document.head.appendChild(meta);
    createdRobots = meta;
  } else {
    for (const meta of robots) {
      setContent(meta, compareOpen ? COMPARE_ROBOTS : NORMAL_ROBOTS, changes);
    }
  }

  const googlebots = Array.from(
    document.head.querySelectorAll<HTMLMetaElement>('meta[name="googlebot"]'),
  );
  if (compareOpen) {
    for (const meta of googlebots) {
      setContent(meta, COMPARE_GOOGLEBOT, changes);
    }
  } else if (googlebots.length === 0) {
    const meta = document.createElement('meta');
    meta.name = 'googlebot';
    meta.content = NORMAL_GOOGLEBOT;
    document.head.appendChild(meta);
    createdGooglebot = meta;
  } else {
    for (const meta of googlebots) setContent(meta, NORMAL_GOOGLEBOT, changes);
  }

  return () => {
    if (createdRobots?.isConnected) createdRobots.remove();
    if (createdGooglebot?.isConnected) createdGooglebot.remove();
    for (const change of changes.reverse()) {
      if (
        change.element.isConnected &&
        change.element.content === change.written
      ) {
        change.element.content = change.previous;
      }
    }
  };
}
