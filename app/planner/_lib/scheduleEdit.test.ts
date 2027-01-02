import { getProgress, type Plan } from './index';
import { place } from './placement';
import { parseBrowserPlan, parsePlan, recoverPlan } from './plan';
import { scheduleEdit, type ScheduleEdit } from './scheduleEdit';
import {
  isOff,
  previewPattern,
  project,
  studySettings,
  terms,
  toggleBreak,
  type Study,
} from './study';

const start = '203102';
const study: Study = { start, pace: 1, breaks: [] };
const plan: Plan = {
  program: 'cs',
  track: 'ai',
  items: [],
  shortlist: ['CS-6515'],
  target: 21,
  study,
};
const item = (courseId: string, term: string, completed = false) => ({
  courseId,
  term,
  completed,
});

function apply(source: Plan, edit: ScheduleEdit) {
  const result = scheduleEdit(
    source,
    studySettings(source, start),
    start,
    edit,
  );
  if (!result?.study) throw new Error('Expected a feasible schedule');
  expect(parseBrowserPlan(result)).toEqual(result);
  return { ...result, study: result.study };
}

it('spills courses in calendar and within-term order, then stops at the first spare seats', () => {
  const source = {
    ...plan,
    study: { ...study, breaks: ['203105'], targets: { 203108: 2 } },
    items: [
      item('CS-6250', '203108'),
      item('CS-6200', start),
      item('CS-6210', start),
      item('CS-6300', '203508'),
    ],
  } satisfies Plan;
  const off = apply(source, { kind: 'term', term: start, load: 'off' });
  expect(off).toEqual({
    ...source,
    study: { ...source.study, breaks: [start, '203105'] },
    items: [
      item('CS-6200', '203108'),
      item('CS-6210', '203108'),
      item('CS-6250', '203202'),
      item('CS-6300', '203508'),
    ],
  });
  const fewer = apply(source, { kind: 'term', term: start, load: 1 });
  expect(fewer.items).toEqual([
    item('CS-6200', start),
    item('CS-6210', '203108'),
    item('CS-6250', '203108'),
    item('CS-6300', '203508'),
  ]);
  const more = apply(fewer, { kind: 'term', term: start, load: 2 });
  expect(more.items).toEqual([
    item('CS-6200', start),
    item('CS-6210', start),
    item('CS-6250', '203108'),
    item('CS-6300', '203508'),
  ]);
  expect(
    apply(more, { kind: 'term', term: start, load: 'auto' }).items,
  ).toEqual(fewer.items);
});

it('makes a summer exception without reactivating other summers or deleting explicit breaks', () => {
  const source = {
    ...plan,
    study: { ...study, breaks: ['203205', '203308'] },
    items: [item('CS-6200', '203105'), item('CS-6210', '203108')],
  };
  const skipped = apply(source, { kind: 'summers', skip: true });
  expect(skipped.items).toEqual([
    item('CS-6200', '203108'),
    item('CS-6210', '203202'),
  ]);
  expect(isOff(skipped.study, '209905')).toBe(true);
  expect(apply(skipped, { kind: 'summers', skip: false })).toEqual(source);
  const auto = apply(skipped, { kind: 'term', term: '203105', load: 'auto' });
  expect(auto.items).toEqual(source.items);
  expect(isOff(auto.study, '203105')).toBe(false);
  expect(isOff(auto.study, '209905')).toBe(true);
  const summer = apply(skipped, { kind: 'term', term: '203105', load: 2 });
  expect(summer.items).toEqual([
    item('CS-6200', '203105'),
    item('CS-6210', '203105'),
  ]);
  expect(isOff(summer.study, '203105')).toBe(false);
  expect(isOff(summer.study, '203305')).toBe(true);
  const restored = apply(summer, { kind: 'summers', skip: false });
  expect(restored.study).toEqual({ ...source.study, targets: { 203105: 2 } });
  expect(restored.items).toEqual(summer.items);
  expect(isOff(restored.study, '203205')).toBe(true);
  expect(isOff(restored.study, '209905')).toBe(false);
});

it('resumes a year at its saved goals without reopening a skipped summer', () => {
  const source = {
    ...plan,
    study: { ...study, skipSummers: true, targets: { 203102: 2, 203105: 3 } },
    items: [
      item('CS-6200', start),
      item('CS-6210', start),
      item('CS-6250', '203108'),
      item('CS-6300', '203202'),
    ],
  } satisfies Plan;
  const paused = apply(source, { kind: 'year', year: '2031', off: true });
  expect(paused.items.map(({ term }) => term)).toEqual([
    '203202',
    '203208',
    '203302',
    '203308',
  ]);
  const unskipped = apply(paused, { kind: 'summers', skip: false });
  expect(isOff(unskipped.study, '203105')).toBe(true);
  expect(apply(paused, { kind: 'year', year: '2031', off: false })).toEqual(
    source,
  );
});

it('does not move history, completed semesters or their mixed planned work', () => {
  const source = {
    ...plan,
    study: { ...study, start: '203005' },
    items: [
      item('CS-6200', '203005'),
      item('CS-6210', '203105', true),
      item('CS-6250', '203105'),
      item('CS-6300', '203205'),
    ],
  };
  const skipped = apply(source, { kind: 'summers', skip: true });
  expect(skipped.items).toEqual([
    ...source.items.slice(0, 3),
    item('CS-6300', '203208'),
  ]);
  expect(isOff(skipped.study, '203005')).toBe(false);
  expect(isOff(skipped.study, '203105')).toBe(false);
  for (const edit of [
    { kind: 'term', term: '203005', load: 'off' },
    { kind: 'term', term: '203105', load: 1 },
    { kind: 'year', year: '2031', off: true },
  ] satisfies ScheduleEdit[]) {
    expect(scheduleEdit(source, source.study, start, edit)).toBeNull();
  }
  const earlier = apply(skipped, { kind: 'term', term: start, load: 3 });
  expect(earlier.items).toEqual(skipped.items);
});

it('skips completed destinations and rejects overflow past the last supported semester atomically', () => {
  const occupied = {
    ...plan,
    items: [item('CS-6200', start), item('CS-6210', '203105', true)],
  };
  const next = apply(occupied, { kind: 'term', term: start, load: 'off' });
  expect(next.items).toEqual([
    item('CS-6210', '203105', true),
    item('CS-6200', '203108'),
  ]);
  const last = {
    ...plan,
    items: [item('CS-6200', '209905'), item('CS-6210', '209908')],
  };
  for (const edit of [
    { kind: 'term', term: '209908', load: 'off' },
    { kind: 'year', year: '2099', off: true },
    { kind: 'summers', skip: true },
    { kind: 'term', term: '210002', load: 2 },
    { kind: 'year', year: '2100', off: true },
  ] satisfies ScheduleEdit[]) {
    expect(scheduleEdit(last, study, start, edit)).toBeNull();
  }
  expect(last.items.map(({ term }) => term)).toEqual(['209905', '209908']);
  expect(last.study).toEqual({ start, pace: 1, breaks: [] });
});

it('extends past six years and uses recurring breaks for forecasts, patterns and placement', () => {
  const breaks = terms.filter((term) => term >= start && term < '203802');
  const source = apply(
    {
      ...plan,
      study: { ...study, breaks },
      items: [item('CS-6200', '203805')],
    },
    { kind: 'summers', skip: true },
  );
  expect(source.items).toEqual([item('CS-6200', '203808')]);
  const calendar = project(source, getProgress(source), source.study, start);
  expect(calendar).toMatchObject({ finish: '204208', longSpan: true });
  expect(previewPattern('21', calendar).targets).toEqual({
    203802: 2,
    203808: 1,
  });
  const ids = new Set(['CS-6515']);
  expect(place(source, ids, { term: '204005' }, '2040')).toBe(source);
  const reopened = toggleBreak(source, source.study, '204005');
  expect(reopened.items).toEqual(source.items);
  expect(place(reopened, ids, { term: '204005' }, '2040').items).toContainEqual(
    item('CS-6515', '204005'),
  );
  expect(toggleBreak(source, source.study, '203808')).toBe(source);
  const year: Study = {
    ...study,
    skipSummers: true,
    breaks: [start, '203108'],
  };
  expect(project(plan, getProgress(plan), year, start).longBreak).toBe(true);
});

it('keeps recurring settings browser-only and rejects contradictory or malformed exceptions', () => {
  const valid = { ...study, skipSummers: true, openSummers: ['203105'] };
  expect(parseBrowserPlan({ ...plan, study: valid })?.study).toEqual(valid);
  expect(parsePlan({ ...plan, study: valid })).toBeNull();
  for (const bad of [
    { ...study, openSummers: ['203105'] },
    { ...valid, skipSummers: false },
    { ...valid, skipSummers: 1 },
    { ...valid, openSummers: [] },
    { ...valid, openSummers: '203105' },
    { ...valid, openSummers: [start] },
    { ...valid, openSummers: ['210005'] },
    { ...valid, openSummers: ['203105', '203105'] },
    { ...valid, breaks: ['203105'] },
    { ...valid, private: 'secret' },
  ]) {
    expect(parseBrowserPlan({ ...plan, study: bad })).toBeNull();
    expect(recoverPlan({ ...plan, study: bad }, 'cs').valid).toBe(false);
  }
  for (const completed of [true, false]) {
    const items = [item('CS-6200', '203205', completed)];
    expect(parseBrowserPlan({ ...plan, study: valid, items })).toBeNull();
  }
});
