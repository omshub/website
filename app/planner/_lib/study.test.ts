import { getProgress, programs, type Plan } from './index';
import { place } from './placement';
import { parseBrowserPlan, parsePlan, recoverPlan } from './plan';
import {
  project,
  studySettings,
  terms,
  toggleBreak,
  type Study,
} from './study';

const study: Study = { start: '203108', pace: 1, breaks: [] };
const plan: Plan = { program: 'cs', track: 'ai', items: [], study };
const item = (courseId: string, term: string, completed = false) => ({
  courseId,
  term,
  completed,
});
function estimate(source: Plan, settings = study) {
  return project(source, getProgress(source), settings, '203102');
}

it('uses real slots for every track, reserving the unplaced practicum for a separate semester', () => {
  for (const { id, tracks, credits } of Object.values(programs)) {
    for (const track of tracks) {
      const source = { ...plan, program: id, track: track.id };
      const result = estimate(source, { ...study, pace: 2 });
      expect(getProgress(source).remainingCredits).toBe(credits);
      expect(result.remaining).toBe(id === 'a' ? 11 : 10);
      expect(result.active).toBe(id === 'cs' ? 5 : 6);
      expect(result.finish).toBe(id === 'cs' ? '203302' : '203305');
      if (id !== 'cs') expect(result.projected.get('203305')).toBe(1);
    }
  }
});

it('rolls fall into spring, skips only explicit breaks and keeps the original placements', () => {
  const source = {
    ...plan,
    items: [item('CS-6200', '203108'), item('CS-6210', '203208')],
  };
  const before = estimate(source);
  expect([...before.projected.keys()].slice(0, 3)).toEqual([
    '203202',
    '203205',
    '203302',
  ]);
  expect(before.finish).toBe('203408');
  const off = toggleBreak(source, study, '203205');
  expect(off.study).toBeDefined();
  if (!off.study) return;
  expect(estimate(off, off.study).finish).toBe('203502');
  expect(toggleBreak(off, off.study, '203205')).toEqual(source);
  expect(toggleBreak(source, study, '203208')).toBe(source);
  const ids = new Set(['CS-6200', 'CS-6515']);
  expect(place(off, ids, { term: '203205' }, '2031')).toBe(off);
  expect(place(off, ids, { term: '203302', index: 0 }, '2031').items).toEqual([
    source.items[1],
    item('CS-6200', '203302'),
    item('CS-6515', '203302'),
  ]);
});

it('counts past completions, reserves future work exactly once and never backfills a completed semester', () => {
  const source = {
    ...plan,
    items: [item('CS-6200', '203108', true), item('CS-6250', '203902')],
  };
  const result = estimate(source, { ...study, pace: 2 });
  expect(result).toMatchObject({
    finish: '203902',
    matched: 2,
    completed: 1,
    remaining: 8,
    active: 5,
  });
  expect(result.projected.has('203108')).toBe(false);
  expect(
    estimate(source, { ...study, start: '203505' }).projected.get('203505'),
  ).toBe(1);
});

const electives = ['CS-6150', 'CS-6200', 'CS-6262', 'CS-6340', 'CS-8803-O15'];
const full = [
  'CS-6300',
  'CS-6476',
  'CS-7650',
  'CS-6515',
  'CS-6795',
  ...electives,
];

it('counts no study terms for a completed degree with an earlier unmatched plan', () => {
  const source = {
    ...plan,
    items: [
      item('CS-6250', '203102'),
      ...full.map((id) => item(id, '203108', true)),
    ],
  };
  expect(getProgress(source)).toMatchObject({
    completedCredits: 30,
    plannedCredits: 0,
  });
  expect(estimate(source)).toMatchObject({
    finish: '203108',
    completed: 10,
    remaining: 0,
    active: 0,
  });
});

it('does not project into completed terms even when the completion adds no coverage', () => {
  const source = {
    ...plan,
    items: [
      ...electives.map((id) => item(id, '203108', true)),
      item('CS-6250', '203202', true),
    ],
  };
  const settings: Study = { ...study, pace: 2 };
  const result = estimate(source, settings);
  expect([...result.projected]).toEqual([
    ['203205', 2],
    ['203208', 2],
    ['203302', 1],
  ]);
  expect(result).toMatchObject({
    completed: 5,
    remaining: 5,
    finish: '203302',
    active: 3,
  });
  expect(estimate(source, { ...settings, breaks: ['203205'] })).toMatchObject({
    finish: '203305',
    active: 3,
  });
});

it('retains unmatched planned workload without treating it as required study', () => {
  const extra = item('ISYE-6748', '203108');
  const source = { ...plan, items: [extra, item('CS-6200', '203502')] };
  const result = estimate(source);
  expect(result.projected.has('203108')).toBe(false);
  expect(result).toMatchObject({ active: 10, remaining: 9, finish: '203502' });
  expect(estimate(source, { ...study, pace: 2 }).projected.get('203108')).toBe(
    1,
  );
  expect(source.items[0]).toEqual(extra);
});

it('finds earliest coverage even when later completed work supplants an earlier elective', () => {
  const source = {
    ...plan,
    items: [
      ...full.map((id) => item(id, '203202')),
      item('CS-6250', '203802', true),
    ],
  };
  expect(getProgress(source).completedCredits).toBe(3);
  expect(
    estimate(source, { ...study, breaks: ['203405', '203408', '203502'] }),
  ).toMatchObject({
    finish: '203202',
    remaining: 0,
    longBreak: false,
    longSpan: false,
  });
});

it('does not delay a partial forecast for a late completed course outside the track', () => {
  const source = {
    ...plan,
    items: [item('CS-6200', '203108'), item('ISYE-6748', '203908', true)],
  };
  expect(estimate(source)).toMatchObject({
    matched: 1,
    finish: '203408',
    longSpan: false,
  });
});

it('keeps ineligible and overlapping practicum placements from discharging more than one requirement', () => {
  for (const [program, track, id, other, credits] of [
    ['a', 'tools', 'ISYE-6748', 'CSE-6748', 6],
    ['cy', 'security', 'CS-6727', 'ECE-6727', 5],
  ] as const) {
    const source = {
      ...plan,
      program,
      track,
      items: [
        item(id, '203202'),
        item(other, '203205'),
        item('CS-6150', '203208'),
      ],
    };
    const progress = getProgress(source);
    expect(progress.plannedCredits).toBe(credits);
    expect(progress.warnings.join(' ')).toContain('eight completed courses');
    expect(estimate(source)).toMatchObject({ matched: 1, practicum: false });
  }
});

it('counts summer in consecutive intentional breaks, not a blank or a trailing gap', () => {
  const breaks = ['203202', '203205', '203208'];
  expect(estimate(plan, { ...study, breaks }).longBreak).toBe(true);
  expect(
    estimate(plan, { ...study, breaks: ['203202', '203208', '203302'] })
      .longBreak,
  ).toBe(false);
  expect(
    estimate(plan, { ...study, breaks: ['203802', '203805', '203808'] })
      .longBreak,
  ).toBe(false);
});

it('distinguishes six full years from the next semester and refuses estimates outside the supported range', () => {
  const since = terms.slice(terms.indexOf(study.start));
  expect(estimate(plan, { ...study, breaks: since.slice(0, 8) }).longSpan).toBe(
    false,
  );
  expect(estimate(plan, { ...study, breaks: since.slice(0, 9) }).longSpan).toBe(
    true,
  );
  expect(estimate(plan, { ...study, start: '209608' }).finish).toBe('209908');
  expect(estimate(plan, { ...study, start: '209702' }).finish).toBeNull();
  expect(
    estimate(
      { ...plan, program: 'a', track: 'tools' },
      { ...study, start: '209608' },
    ).finish,
  ).toBeNull();
  expect(estimate(plan, { ...study, breaks: since }).finish).toBeNull();
});

it('reads legacy drafts without changing order and limits timeline settings to local plans', () => {
  const legacy = {
    program: 'cs',
    track: 'ai',
    items: [item('CS-6200', '203408'), item('CS-6250', '203205', true)],
  };
  expect(parseBrowserPlan(legacy)).toEqual(legacy);
  expect(
    studySettings({ ...plan, study: undefined, items: legacy.items }, '203202')
      .start,
  ).toBe('203205');
  expect(parseBrowserPlan({ ...legacy, study })).toEqual({ ...legacy, study });
  expect(parsePlan({ ...legacy, study })).toBeNull();
  for (const bad of [
    { pace: 4 },
    { start: '210002' },
    { breaks: ['203205'] },
    { breaks: ['203308', '203308'] },
    { breaks: ['203309'] },
    { owner: 'private' },
  ]) {
    const draft = { ...legacy, study: { ...study, ...bad } };
    expect(parseBrowserPlan(draft)).toBeNull();
    expect(recoverPlan(draft, 'cs')).toEqual({ valid: false, plan: legacy });
  }
});
