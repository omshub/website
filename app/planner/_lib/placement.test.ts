import type { Plan } from './index';
import { place } from './placement';

const spring = '203202';
const summer = '203205';
const fall = '203208';
const plan: Plan = {
  program: 'cs',
  track: 'ai',
  target: 27,
  shortlist: ['CS-6200', 'CS-6250'],
  items: [
    { courseId: 'CS-6601', term: fall, completed: true },
    { courseId: 'CS-6515', term: spring, completed: false },
    { courseId: 'CS-6210', term: summer, completed: false },
    { courseId: 'CS-6300', term: spring, completed: true },
    { courseId: 'CS-7641', term: summer, completed: true },
    { courseId: 'CS-6400', term: spring, completed: false },
  ],
};

it('places in board order then pick order, preserving other rows, metadata and bookmarks', () => {
  const selected = new Set([
    'CS-6601',
    'CS-6250',
    'CS-6400',
    'CS-6515',
    'CS-7642',
  ]);
  const next = place(plan, selected, { term: summer, index: 1 }, '2032');
  expect(next).toEqual({
    ...plan,
    shortlist: ['CS-6200'],
    items: [
      plan.items[2],
      plan.items[3],
      { ...plan.items[1], term: summer },
      { ...plan.items[5], term: summer },
      { ...plan.items[0], term: summer },
      { courseId: 'CS-6250', term: summer, completed: false },
      { courseId: 'CS-7642', term: summer, completed: false },
      plan.items[4],
    ],
  });
});

it.each([0, 1])(
  'uses gap %i after excluding nonadjacent picks from the same lane',
  (index) => {
    const ids = new Set(['CS-6400', 'CS-6515']);
    const next = place(plan, ids, { term: spring, index }, '2032');
    expect(
      next.items
        .filter((item) => item.term === spring)
        .map((item) => item.courseId),
    ).toEqual(
      index
        ? ['CS-6300', 'CS-6515', 'CS-6400']
        : ['CS-6515', 'CS-6400', 'CS-6300'],
    );
    expect(place(next, ids, { term: spring, index }, '2032')).toBe(next);
  },
);

it('rejects unavailable IDs, stale terms, duplicate rows and impossible gaps as one unit', () => {
  const ids = new Set(['CS-6515', 'CS-6601']);
  for (const term of ['203212', '210002', ''])
    expect(place(plan, ids, { term, index: 0 }, '2032')).toBe(plan);
  for (const index of [-1, 0.5, 3, NaN])
    expect(place(plan, ids, { term: summer, index }, '2032')).toBe(plan);
  for (const invalid of ['not-a-course', 'ISYE-6748'])
    expect(
      place(
        plan,
        new Set([...ids, invalid]),
        { term: summer, index: 0 },
        '2032',
      ),
    ).toBe(plan);
  const duplicate = { ...plan, items: [...plan.items, plan.items[1]] };
  expect(place(duplicate, ids, { term: summer, index: 0 }, '2032')).toBe(
    duplicate,
  );
});
