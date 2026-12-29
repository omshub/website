import { programs } from './curriculum';
import { parsePlan, recoverPlan } from './plan';

const item = { courseId: 'CS-6200', term: '202702', completed: false };
const plan = { program: 'cs', track: programs.cs.tracks[0].id, items: [item] };

it('restores every track from the original notebook format', () => {
  for (const { id, tracks } of Object.values(programs)) {
    for (const track of tracks) {
      const original = { program: id, track: track.id, items: [] };
      expect(parsePlan(original)).toEqual(original);
    }
  }
});

it('normalizes exact former IDs in the plan and shortlist', () => {
  expect(
    parsePlan({
      ...plan,
      items: [{ ...item, courseId: 'CS-8803-O02' }],
      shortlist: ['CS-8803-GA'],
      target: 25,
    }),
  ).toEqual({ ...plan, shortlist: ['CS-6515'], target: 25 });
});

it.each([
  { program: 'toString' },
  { track: '' },
  { target: 0 },
  { target: 169 },
  { target: 2.5 },
  { shortlist: ['constructor'] },
  { shortlist: ['CS-8803-O02'] },
  { shortlist: ['CS-6515', 'CS-8803-GA'] },
  { shortlist: null },
  { items: [{ ...item, term: '202712' }] },
  { items: [{ ...item, completed: 'false' }] },
  { items: [{ ...item, workload: 10 }] },
  { residency: 'us' },
  { tuition: 100 },
])('rejects invalid or derived fields %j', (bad) => {
  expect(parsePlan({ ...plan, ...bad })).toBeNull();
});

it('allows only local recovery to keep the completed course from a duplicate', () => {
  const damaged = {
    ...plan,
    items: [item, { ...item, courseId: 'CS-8803-O02', completed: true }],
  };
  expect(parsePlan(damaged)).toBeNull();
  expect(recoverPlan(damaged, 'cs')).toEqual({
    valid: false,
    plan: { ...plan, items: [{ ...item, completed: true }] },
  });
});
