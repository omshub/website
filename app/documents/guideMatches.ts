import type { StudentGuides } from '@/lib/studentResourceFields';
import { getTermLabel } from '../schedule/_lib/semesters';

export const programNames = { cs: 'OMSCS', a: 'OMSA', cy: 'OMSCyber' };
export const searchLimit = 100;
type Guide = StudentGuides['guides'][number];

export type Suggestion = {
  guide: Guide;
  id: string;
  title: string;
  detail: string;
};

export function searchGuides(
  library: StudentGuides['guides'],
  query: string,
  topic: string,
) {
  const words = query.toLowerCase().match(/\S+/g) ?? [];
  const guides: Guide[] = [];
  const sections: Suggestion[] = [];
  const matches = (text: string) => words.every((word) => text.includes(word));
  for (const guide of library) {
    if (topic && topic !== guide.topic) continue;
    if (!words.length) {
      guides.push(guide);
      continue;
    }
    const chapters = guide.sections.map(({ heading, paragraphs }) =>
      [heading, ...paragraphs].join(' ').toLowerCase(),
    );
    const text = [
      guide.title,
      guide.topic,
      guide.summary,
      ...guide.programs.map((program) => programNames[program]),
      guide.term && getTermLabel(guide.term),
      ...guide.sources,
      ...chapters,
    ]
      .join(' ')
      .toLowerCase();
    if (!matches(text)) continue;
    guides.push(guide);
    guide.sections.forEach(({ heading, paragraphs }, index) => {
      if (!matches(chapters[index])) return;
      const sentences = paragraphs.flatMap((p) => p.split(/(?<=[.!?])\s+/));
      const detail =
        sentences.find((s) => matches(s.toLowerCase())) ??
        sentences.find((s) =>
          words.some((word) => s.toLowerCase().includes(word)),
        ) ??
        guide.title;
      sections.push({
        guide,
        id: `section-${index}-${guide.slug}`,
        title: heading,
        detail,
      });
    });
  }
  return { guides, sections, words };
}
