import { courses, programs, type Plan } from '../_lib';
import { terms, type Study } from '../_lib/study';
import { readPlanLink, shareSnapshot } from '../planLink';

const item = { term: '202702', courseId: 'CS-6515', completed: false };
const plan = { program: programs.cs.id, track: 'ai', items: [item] };

test('an existing link stays fixed and never includes private plan or course fields', () => {
  const privatePlan = {
    ...plan,
    id: 'private-plan',
    name: 'My draft',
    notes: 'Private notes',
    title: 'Private title',
    workloads: { 'CS-6515': 12.5 },
    owner: 'private-owner',
    target: 12,
    shortlist: ['CS-7641'],
    residency: 'inState',
    tuition: 100,
    items: [{ ...item, completed: true, grade: 'A', cost: 50 }],
  };
  const link = shareSnapshot(privatePlan);
  privatePlan.items[0].term = '202708';
  privatePlan.track = 'ml';
  expect(link).toEqual({
    hash: '#plan=v1.cs.ai.1.202702~CS-6515',
    snapshot: plan,
  });
  expect(readPlanLink(link?.hash ?? '')).toEqual(plan);
});

test('every path and course fits in a fragment and preserves within-term order without private fields', () => {
  const items = courses.map(({ id }) => ({ ...item, courseId: id }));
  for (const { id: program, tracks } of Object.values(programs)) {
    for (const { id: track } of tracks) {
      const source = { program, track, items };
      const link = shareSnapshot(source);
      expect(link?.hash).not.toMatch(/completed|shortlist|target|private/);
      expect(readPlanLink(link?.hash ?? '')).toEqual({
        program,
        track,
        items,
      });
      const completed = items.map((course) => ({
        ...course,
        completed: true,
      }));
      expect(shareSnapshot({ ...source, items: completed })?.hash).toBe(
        link?.hash,
      );
      const reverse = items.map((course) => ({ ...course })).reverse();
      const reversed = shareSnapshot({ ...source, items: reverse });
      expect(reversed?.hash).not.toBe(link?.hash);
      expect(readPlanLink(reversed?.hash ?? '')?.items).toEqual(reverse);
    }
  }
});

test('sorts link rows by term only and keeps deliberate within-term order', () => {
  const ordered = {
    ...plan,
    items: [
      { term: '202708', courseId: 'CS-7641', completed: false },
      { term: '202702', courseId: 'CS-6515', completed: false },
      { term: '202702', courseId: 'CS-6601', completed: false },
      { term: '202708', courseId: 'CS-7646', completed: false },
    ],
  };
  const link = shareSnapshot(ordered);
  expect(link?.hash).toBe(
    '#plan=v1.cs.ai.4.202702~CS-6515.202702~CS-6601.202708~CS-7641.202708~CS-7646',
  );
  expect(readPlanLink(link?.hash ?? '')).toEqual({
    ...ordered,
    items: [
      { term: '202702', courseId: 'CS-6515', completed: false },
      { term: '202702', courseId: 'CS-6601', completed: false },
      { term: '202708', courseId: 'CS-7641', completed: false },
      { term: '202708', courseId: 'CS-7646', completed: false },
    ],
  });
});

test('moving a course to another semester changes the link and the recovered timetable', () => {
  const first = shareSnapshot(plan);
  const moved = shareSnapshot({
    ...plan,
    items: [{ ...item, term: '202705' }],
  });
  expect(moved?.hash).not.toBe(first?.hash);
  expect(readPlanLink(moved?.hash ?? '')?.items).toEqual([
    { ...item, term: '202705' },
  ]);
});

test('shares dated goals, including paused and empty semesters, without private state', () => {
  const study: Study = {
    start: '202702',
    pace: 1,
    breaks: ['202705'],
    targets: { 202702: 2, 202705: 1, 202802: 3 },
  };
  const link = shareSnapshot({
    ...plan,
    study,
    items: [{ ...item, completed: true }],
    target: 42,
    shortlist: ['CS-6200'],
  });
  expect(link?.hash).toBe(
    '#plan=v3.202702.1.1.202705.3.202702~2,202705~1,202802~3.cs.ai.1.202702~CS-6515',
  );
  expect(readPlanLink(link?.hash ?? '')).toEqual({ ...plan, study });
  const all = {
    ...plan,
    items: [],
    study: {
      ...study,
      targets: Object.fromEntries(terms.map((term) => [term, 2 as const])),
    },
  };
  expect(readPlanLink(shareSnapshot(all)?.hash ?? '')).toEqual(all);
  expect(
    shareSnapshot({ ...all, study: { ...all.study, breaks: terms } }),
  ).toBeNull();
  for (const field of [
    '0.',
    '1.',
    '2.202702~2',
    '2.202702~2,202702~3',
    '1.202705~2,202802~3',
    '1.202712~1',
    '1.202702~2~owner',
    '1.202702~01',
    '1.202702~4',
    '1.__proto__~1',
  ]) {
    expect(readPlanLink(`#plan=v3.202702.1.0..${field}.cs.ai.0`)).toBeNull();
  }
});

test('shares intentional breaks and pace without private state or partial imports', () => {
  const study = {
    start: '202608',
    pace: 2,
    breaks: ['202705', '202805'],
  } as const;
  const source = {
    ...plan,
    study: { ...study, breaks: [...study.breaks] },
    items: [{ ...item, completed: true }],
    target: 10,
    shortlist: ['CS-6200'],
    owner: 'private',
  };
  const link = shareSnapshot(source);
  expect(link?.hash).toBe(
    '#plan=v2.202608.2.2.202705,202805.cs.ai.1.202702~CS-6515',
  );
  expect(readPlanLink(link?.hash ?? '')).toEqual({ ...plan, study });
  expect(
    readPlanLink(shareSnapshot({ ...source, items: [] })?.hash ?? ''),
  ).toEqual({ ...plan, items: [], study });
  for (const settings of [
    '202608.2.1.202702',
    '202608.2.2.202705',
    '202608.2.2.202705,202705',
    '202608.2.1.202712',
    '202608.02.0.',
    '202608.4.0.',
  ]) {
    expect(
      readPlanLink(`#plan=v2.${settings}.cs.ai.1.202702~CS-6515`),
    ).toBeNull();
  }
});

test('shares the recurring rule, exceptions and paused goals without completion status', () => {
  const study: Study = {
    start: '202702',
    pace: 1,
    breaks: ['202805'],
    skipSummers: true,
    openSummers: ['203505', '204005'],
    targets: { 202705: 2, 203505: 1 },
  };
  const summer = { ...item, term: '203505' };
  const link = shareSnapshot({
    ...plan,
    study,
    items: [{ ...summer, completed: true }],
    shortlist: ['CS-6200'],
    target: 42,
  });
  expect(link?.hash).toBe(
    '#plan=v4.202702.1.1.202805.2.203505,204005.2.202705~2,203505~1.cs.ai.1.203505~CS-6515',
  );
  expect(readPlanLink(link?.hash ?? '')).toEqual({
    ...plan,
    items: [summer],
    study,
  });
  const empty: Plan = {
    ...plan,
    items: [],
    study: { start: '202702', pace: 1, breaks: [], skipSummers: true },
  };
  expect(readPlanLink(shareSnapshot(empty)?.hash ?? '')).toEqual(empty);
  expect(
    shareSnapshot({ ...empty, items: [{ ...item, term: '209905' }] }),
  ).toBeNull();
});

test.each([
  '0..0..0..cs.ai.1.202705~CS-6515',
  '0..1.202702.0..cs.ai.0',
  '0..2.202705.0..cs.ai.0',
  '0..2.202705,202705.0..cs.ai.0',
  '1.202705.1.202705.0..cs.ai.0',
  '0..0..1..cs.ai.0',
  '0..0..0.202705~2.cs.ai.0',
  '0..0..0..cs.ai.1',
  '0..0..cs.ai.0',
])('rejects an invalid recurring schedule %s', (tail) => {
  expect(readPlanLink(`#plan=v4.202702.1.${tail}`)).toBeNull();
});

test('resolves an exact former course number to its current course', () => {
  expect(readPlanLink('#plan=v1.cs.ai.1.202702~CS-8803-GA')).toEqual(plan);
});

test.each([
  '',
  '#plan=',
  '#plan=v2.cs.ai.1.202702~CS-6515',
  '#plan=v1.cs.ai.0',
  '#plan=v1.cs.ai.2.202702~CS-6515',
  '#plan=v1.cs.ai.1.202702~CS-6515.202705~CS-7641',
  '#plan=v1.cs.ai.1.202702~CS-6515~true',
  '#plan=v1.cs.ai.1.202702~CS-6515&plan=v1.cs.ai.1.202705~CS-7641',
  '#plan=v1.cs.ai.1.202702~CS-6515?target=12',
  '#plan=v1.cs.ai.1.202702~%E0%A4%A',
  '#plan=v1.cs.ai.1.202702~CS-8803',
  '#plan=v1.cs.ai.1.202702~constructor',
  '#plan=v1.__proto__.ai.1.202702~CS-6515',
  '#plan=v1.cy.ai.1.202702~CS-6515',
  '#plan=v1.a.security.1.202702~CS-6035',
  '#plan=v1.cs.tools.1.202702~CS-6515',
  '#plan=v1.cs.unknown.1.202702~CS-6515',
  '#plan=v1.unknown.ml.1.202702~CS-6515',
  '#plan=v1.cs.ml.1.202702~CS-9999',
  '#plan=v1.cs.ai.1.202712~CS-6515',
  '#plan=v1.cs.ai.1.199908~CS-6515',
  '#plan=v1.cs.ai.2.202702~CS-6515.202708~CS-6515',
  '#plan=v1.cs.ai.2.202702~CS-8803-GA.202705~CS-6515',
  '#plan=v1.cs.ai.1.202702~' + 'x'.repeat(4096),
  '#plan=v1.cs.ai.5000' + '.202702~CS-6515'.repeat(5000),
])('rejects the entire invalid snapshot %#', (hash) => {
  expect(readPlanLink(hash)).toBeNull();
});

test('does not produce links for empty plans, duplicate courses or injected fields', () => {
  for (const items of [
    [],
    [item, item],
    [{ ...item, courseId: 'CS-6515&target=10' }],
  ]) {
    expect(shareSnapshot({ ...plan, items })).toBeNull();
  }
});
