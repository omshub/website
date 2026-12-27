import 'server-only';
import { check, row, text } from './courseDataFields';

type Program = 'cs' | 'a' | 'cy';
type RelatedPath = '/costs' | '/schedule' | '/course' | '/recents';

export interface StudentGuides {
  schemaVersion: 1;
  guides: readonly {
    slug: string;
    title: string;
    topic: string;
    summary: string;
    programs: readonly Program[];
    term: string | null;
    verifiedOn: string;
    sources: readonly string[];
    sections: readonly {
      heading: string;
      paragraphs: readonly string[];
    }[];
    related: readonly RelatedPath[];
  }[];
}

type ResidencyRates<T> = { inState: T; outOfState: T; outOfCountry: T };
type TuitionFee = { threshold: number; below: number; atOrAbove: number };

export interface TuitionSchedule {
  schemaVersion: 1;
  asOf: string;
  terms: readonly {
    term: string;
    rates: Record<Program, ResidencyRates<number>>;
    fee: TuitionFee;
    paymentDeadline: { date: string; time: string } | null;
  }[];
}

export interface TuitionHistory {
  schemaVersion: 1;
  asOf: string;
  entries: readonly {
    term: string;
    program: Program;
    rate: number | ResidencyRates<number | null>;
    fee: TuitionFee | null;
    source: string;
  }[];
}

function items<T>(
  value: unknown,
  project: (entry: unknown) => T,
): readonly T[] {
  check(Array.isArray(value) && value.length > 0);
  return value.map(project);
}

function termCode(value: unknown) {
  const code = text(value);
  check(/^20\d{2}(?:02|05|08)$/.test(code));
  return code;
}

function calendarDate(value: unknown) {
  const date = text(value);
  check(/^20\d{2}-\d{2}-\d{2}$/.test(date));
  const time = Date.parse(date);
  check(
    Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date,
  );
  return date;
}

const controls = new RegExp('[\\p{Cc}\\p{Cf}\\p{Cs}\\p{Zl}\\p{Zp}]', 'u');
const link =
  /\/\/|\b(?:https?|ftp|mailto|javascript|data|file):\S|[\w-]\.[a-z]{2,}\b|\b(?:\d{1,3}\.){3}\d{1,3}\b/i;
const markup =
  /[<>@`[\]*]|^#{1,6}\s|\b_[^_]+_\b|__|~~|&(?:#\d+|#x[\da-f]+|\w+);/i;

function plainText(value: unknown) {
  const label = text(value);
  check(label.length > 0 && label.trim() === label);
  check(!controls.test(label) && !link.test(label) && !markup.test(label));
  return label;
}

function program(value: unknown): Program {
  check(value === 'cs' || value === 'a' || value === 'cy');
  return value;
}

function relatedPath(value: unknown): RelatedPath {
  check(
    value === '/costs' ||
      value === '/schedule' ||
      value === '/course' ||
      value === '/recents',
  );
  return value;
}

function projectGuides(value: unknown): StudentGuides {
  const root = row(value);
  check(root.schemaVersion === 1);
  const slugs = new Set<string>();
  const guides = items(root.guides, (entry) => {
    const guide = row(entry);
    const slug = text(guide.slug);
    check(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && !slugs.has(slug));
    slugs.add(slug);
    const programs = items(guide.programs, program);
    check(new Set(programs).size === programs.length);
    check(Array.isArray(guide.related));
    const related = guide.related.map(relatedPath);
    check(new Set(related).size === related.length);
    return {
      slug,
      title: plainText(guide.title),
      topic: plainText(guide.topic),
      summary: plainText(guide.summary),
      programs,
      term: guide.term === null ? null : termCode(guide.term),
      verifiedOn: calendarDate(guide.verifiedOn),
      sources: items(guide.sources, plainText),
      sections: items(guide.sections, (item) => {
        const section = row(item);
        return {
          heading: plainText(section.heading),
          paragraphs: items(section.paragraphs, plainText),
        };
      }),
      related,
    };
  });
  return { schemaVersion: 1, guides };
}

function positiveInteger(value: unknown) {
  check(typeof value === 'number' && Number.isSafeInteger(value) && value > 0);
  return value;
}

function rates<T>(
  value: unknown,
  amount: (value: unknown) => T,
): ResidencyRates<T> {
  const rate = row(value);
  return {
    inState: amount(rate.inState),
    outOfState: amount(rate.outOfState),
    outOfCountry: amount(rate.outOfCountry),
  };
}

function tuitionFee(value: unknown): TuitionFee {
  const fee = row(value);
  const below = positiveInteger(fee.below);
  const atOrAbove = positiveInteger(fee.atOrAbove);
  check(below <= atOrAbove);
  return { threshold: positiveInteger(fee.threshold), below, atOrAbove };
}

function paymentDeadline(value: unknown, term: string) {
  if (value === null) return null;
  const deadline = row(value);
  const date = calendarDate(deadline.date);
  const time = text(deadline.time);
  check(date.slice(0, 4) === term.slice(0, 4));
  check(/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time));
  return { date, time };
}

function projectTuition(value: unknown): TuitionSchedule {
  const root = row(value);
  check(root.schemaVersion === 1);
  const asOf = calendarDate(root.asOf);
  let previous: string | undefined;
  const terms = items(root.terms, (entry) => {
    const data = row(entry);
    const term = termCode(data.term);
    check(previous === undefined || previous > term);
    previous = term;
    const tuition = row(data.rates);
    return {
      term,
      rates: {
        cs: rates(tuition.cs, positiveInteger),
        a: rates(tuition.a, positiveInteger),
        cy: rates(tuition.cy, positiveInteger),
      },
      fee: tuitionFee(data.fee),
      paymentDeadline: paymentDeadline(data.paymentDeadline, term),
    };
  });
  return { schemaVersion: 1, asOf, terms };
}

function historicalRate(value: unknown) {
  if (typeof value === 'number') return positiveInteger(value);
  const groups = rates(value, (amount) =>
    amount === null ? null : positiveInteger(amount),
  );
  check(
    groups.inState !== null ||
      groups.outOfState !== null ||
      groups.outOfCountry !== null,
  );
  return groups;
}

function projectTuitionHistory(value: unknown): TuitionHistory {
  const root = row(value);
  check(root.schemaVersion === 1);
  const asOf = calendarDate(root.asOf);
  let previous: TuitionHistory['entries'][number] | undefined;
  const entries = items(root.entries, (entry) => {
    const data = row(entry);
    const term = termCode(data.term);
    const id = program(data.program);
    check(term < '202608');
    check(
      !previous ||
        previous.term > term ||
        (previous.term === term && previous.program < id),
    );
    const source = plainText(data.source);
    check(source.length <= 120 && !/[/\\]/.test(source));
    const charge = {
      term,
      program: id,
      rate: historicalRate(data.rate),
      fee: data.fee === null ? null : tuitionFee(data.fee),
      source,
    };
    previous = charge;
    return charge;
  });
  return { schemaVersion: 1, asOf, entries };
}

export const studentGuidesFile = {
  path: 'static/student-guides.json',
  project: projectGuides,
  ttl: 60,
} as const;

export const tuitionFile = {
  path: 'static/tuition.json',
  project: projectTuition,
  ttl: 60,
} as const;

export const tuitionHistoryFile = {
  path: 'static/tuition-history.json',
  project: projectTuitionHistory,
  ttl: 60,
} as const;
