import { courses, getProgress, type PlanItem, type ProgramId } from './index';

function item(courseId: string, completed = true, term = '202602'): PlanItem {
  return { courseId, completed, term };
}

function plan(
  program: ProgramId,
  track: string,
  ids: string[],
  practicum?: string,
) {
  const items = ids.map((id) => item(id));
  if (practicum) items.push(item(practicum, true, '202608'));
  return getProgress({ program, track, items });
}

const free = ['CS-6150', 'CS-6200', 'CS-6262', 'CS-6340', 'CS-8803-O15'];
const analytics = [
  'CSE-6040',
  'ISYE-6501',
  'MGT-6201',
  'MGT-6203',
  'CSE-6242',
  'ISYE-6414',
  'ISYE-6644',
];
const cyber = ['CS-6035', 'PUBP-6725'];
const security = [
  ...cyber,
  'CS-6260',
  'CS-6238',
  'CS-6262',
  'CS-6265',
  'CS-6264',
  'CS-6250',
  'PUBP-6501',
];

describe('degree plans', () => {
  const examples: [ProgramId, string, number, string[], string?][] = [
    [
      'cs',
      'ai',
      30,
      ['CS-6300', 'CS-6476', 'CS-7650', 'CS-6515', 'CS-6795', ...free],
    ],
    [
      'cs',
      'systems',
      30,
      [
        'CS-6515',
        'CS-6250',
        'CS-6210',
        'CS-6290',
        'CS-8803-O08',
        'CSE-6220',
        'CS-6150',
        'CS-7470',
        'CS-6601',
        'CS-7641',
      ],
    ],
    [
      'cs',
      'graphics',
      30,
      ['CS-6515', 'CS-6491', 'CS-7496', 'CS-6476', 'CS-6457', ...free],
    ],
    [
      'cs',
      'robotics',
      30,
      ['CS-6515', 'CS-6601', 'CS-7711', 'CS-7639', 'CS-7638', ...free],
    ],
    [
      'cs',
      'hci',
      30,
      ['CS-7470', 'CS-6750', 'CS-6435', 'CS-6440', 'CS-7711', ...free],
    ],
    [
      'cs',
      'ml',
      30,
      ['CS-6515', 'CS-7641', 'CS-7642', 'CS-7643', 'ISYE-6420', ...free],
    ],
    [
      'a',
      'tools',
      36,
      [...analytics, 'ISYE-6413', 'ISYE-6650', 'CS-7280'],
      'ISYE-6748',
    ],
    [
      'a',
      'business',
      36,
      [...analytics, 'ISYE-7406', 'MGT-6033', 'MGT-6655'],
      'MGT-6748',
    ],
    [
      'a',
      'computational',
      36,
      [...analytics, 'ISYE-6740', 'CS-7642', 'CSE-8803-ANLP'],
      'CSE-6748',
    ],
    [
      'a',
      'computational',
      36,
      [...analytics, 'ISYE-6740', 'ISYE-6413', 'MGT-6033'],
      'CSE-6748',
    ],
    ['cy', 'security', 32, security, 'CS-6727'],
    [
      'cy',
      'physical',
      32,
      [
        ...cyber,
        'ECE-6320',
        'ECE-6374',
        'ECE-6770',
        'ECE-8823',
        'ECE-6323',
        'ECE-8843',
        'CS-6260',
      ],
      'ECE-6727',
    ],
    [
      'cy',
      'policy',
      32,
      [
        ...cyber,
        'PUBP-6540',
        'MGT-6727',
        'INTA-6103',
        'INTA-6450',
        'CS-6260',
        'CS-6750',
        'CS-6250',
      ],
      'PUBP-6727',
    ],
  ];

  for (const [program, track, credits, ids, practicum] of examples) {
    it(`covers ${program} ${track} once per course with ${ids.at(-1)}`, () => {
      const result = plan(program, track, ids, practicum);
      expect(result.completedCredits).toBe(credits);
      expect(result.plannedCredits).toBe(0);
      expect(result.remainingCredits).toBe(0);
      expect(result.warnings).toEqual([]);
      const assigned = result.decisions.flatMap((decision) => {
        expect(decision.completed).toHaveLength(decision.required);
        return decision.matched;
      });
      expect(assigned.sort()).toEqual(
        (practicum ? [...ids, practicum] : [...ids]).sort(),
      );
    });
  }

  it('moves a flexible choice to cover both Policy electives, regardless of input order', () => {
    const ids = ['CS-6260', 'CS-6250', 'CS-6750'];
    const result = plan('cy', 'policy', ids);
    expect(result.decisions.find((d) => d.id === 'flexible')?.matched).toEqual([
      'CS-6750',
    ]);
    expect(result.decisions.find((d) => d.id === 'electives')?.matched).toEqual(
      ['CS-6250', 'CS-6260'],
    );
    expect(plan('cy', 'policy', ids.reverse())).toEqual(result);
  });

  const policyBeforePracticum = [
    item('CS-6035', true, '202302'),
    item('PUBP-6725', true, '202302'),
    item('MGT-6727', true, '202305'),
    item('PUBP-6501', true, '202305'),
    item('PUBP-6502', true, '202308'),
    item('INTA-6450', true, '202308'),
    item('CS-6260', true, '202402'),
    item('CS-6750', true, '202402'),
  ];
  const policyPlan = [
    ...policyBeforePracticum,
    item('INTA-6742', false, '202405'),
    item('PUBP-6727', false, '202502'),
  ];
  const policyCases: [string, PlanItem[], number, number][] = [
    ['the original eight completions', policyPlan, 24, 8],
    [
      'an extra planned elective',
      [...policyPlan, item('CS-6400', false, '202408')],
      24,
      8,
    ],
    [
      'an elective completed after the practicum',
      [...policyPlan, item('CS-6400', true, '202505')],
      27,
      5,
    ],
    [
      'an extra planned elective after completing the degree plan',
      [
        ...policyPlan.map((course) => ({ ...course, completed: true })),
        item('CS-6400', false, '202505'),
      ],
      32,
      0,
    ],
  ];
  for (const [scenario, items, completed, planned] of policyCases) {
    it(`preserves Policy credit and practicum timing with ${scenario}`, () => {
      for (const order of [
        items,
        [...items].reverse(),
        [...items.slice(7), ...items.slice(0, 7)],
      ]) {
        const result = getProgress({
          program: 'cy',
          track: 'policy',
          items: order,
        });
        expect(result.completedCredits).toBe(completed);
        expect(result.plannedCredits).toBe(planned);
        expect(result.remainingCredits).toBe(0);
        expect(
          result.decisions.find((d) => d.id === 'flexible')?.completed,
        ).toEqual(['CS-6750']);
        expect(result.warnings.join(' ')).not.toContain('eight completed');
      }
    });
  }

  it('does not let a later cross-listing erase an earlier eligible completion', () => {
    const items = [
      ...policyBeforePracticum.filter(
        ({ courseId }) => courseId !== 'INTA-6450',
      ),
      item('CS-6239', true, '202405'),
      item('PUBP-8833', true, '202505'),
      item('CS-6400', true, '202505'),
      item('PUBP-6727', false, '202502'),
    ];
    const result = getProgress({ program: 'cy', track: 'policy', items });
    expect(result.completedCredits).toBe(27);
    expect(result.warnings.join(' ')).not.toContain('eight completed');
    expect(result.decisions.find((d) => d.id === 'policy')?.matched).toContain(
      'PUBP-8833',
    );
  });

  it('does not inflate prior completions with duplicate, unsupported or concurrent courses', () => {
    const items = [
      ...policyBeforePracticum.slice(0, 7),
      item('CS-6260', true, '202408'),
      item('MGT-6203', true, '202408'),
      item('CS-6750', true, '202502'),
      item('PUBP-6727', false, '202502'),
    ];
    const result = getProgress({ program: 'cy', track: 'policy', items });
    expect(result.warnings.join(' ')).toContain('eight completed');
    expect(result.plannedCredits).toBe(5);
  });

  it('preserves completed electives under the CS cap unless another valid slot can be filled', () => {
    const items = [
      item('ISYE-6501'),
      item('MGT-6311'),
      item('ISYE-6420', false),
      item('CS-6150'),
      item('CS-6200'),
      item('CS-6238'),
    ];
    const result = getProgress({ program: 'cs', track: 'ml', items });
    expect(result.completedCredits).toBe(15);
    expect(result.plannedCredits).toBe(0);
    const expanded = getProgress({
      program: 'cs',
      track: 'ml',
      items: [...items, item('CS-6250', false)],
    });
    expect(expanded.completedCredits).toBe(12);
    expect(expanded.plannedCredits).toBe(6);
    expect(
      expanded.decisions.find((d) => d.id === 'electives')?.matched,
    ).toEqual(['ISYE-6420']);
  });

  it('keeps completed specialization choices ahead of later free electives on tied plans', () => {
    const result = getProgress({
      program: 'cs',
      track: 'ml',
      items: [
        item('CS-7642'),
        item('CS-7643'),
        item('CS-7646'),
        item('CS-7650', false, '202608'),
      ],
    });
    expect(
      result.decisions.find((d) => d.id === 'electives')?.completed,
    ).toEqual(['CS-7642', 'CS-7643', 'CS-7646']);
    expect(result.decisions.find((d) => d.id === 'free')?.matched).toEqual([
      'CS-7650',
    ]);
  });

  it('requires a robotics course even when ten courses and three perception electives are present', () => {
    const result = plan('cs', 'robotics', [
      'CS-6515',
      'CS-7641',
      'CS-6475',
      'CS-6476',
      'CS-7711',
      ...free,
    ]);
    expect(result.remainingCredits).toBe(3);
    expect(result.decisions.find((d) => d.id === 'robotics')?.matched).toEqual(
      [],
    );
  });

  it('does not reuse the HCI core to meet the interactive minimum', () => {
    const result = plan('cs', 'hci', [
      'CS-6750',
      'CS-7470',
      'CS-6435',
      'CS-6457',
      'CS-6460',
    ]);
    expect(
      result.decisions.find((d) => d.id === 'interactive')?.matched,
    ).toEqual([]);
    expect(result.completedCredits).toBe(15);
  });

  it('counts ISYE 6420 against the degree-wide six-credit limit even in the ML specialization', () => {
    const result = plan('cs', 'ml', [
      'ISYE-6420',
      'ISYE-6501',
      'MGT-6311',
      'CSE-6220',
    ]);
    expect(result.completedCredits).toBe(9);
    expect(result.decisions.find((d) => d.id === 'electives')?.matched).toEqual(
      ['ISYE-6420'],
    );
    expect(result.warnings).toHaveLength(1);
  });

  it('deduplicates repeated sections, former course numbers and retakes, preferring completion', () => {
    const section = { ...item('CS-7711', false, '202608'), crn: '12345' };
    const items = [
      section,
      { ...section },
      { ...section, crn: '12346' },
      item('CS-8803-O29'),
      item('CS-8803-O15', false),
      item('CS-8803-O08'),
    ];
    const result = getProgress({ program: 'cs', track: 'systems', items });
    expect(result.completedCredits).toBe(6);
    expect(result.plannedCredits).toBe(3);
    expect(result.remainingCredits).toBe(21);
    expect(result.decisions.find((d) => d.id === 'electives')?.matched).toEqual(
      ['CS-8803-O08'],
    );
    expect(result.decisions.find((d) => d.id === 'free')?.completed).toEqual([
      'CS-7711',
    ]);
  });

  it('does not replace the required computational course with another statistics or track elective', () => {
    const result = plan(
      'a',
      'computational',
      [...analytics, 'ISYE-6413', 'CS-6400', 'CS-6601'],
      'CSE-6748',
    );
    expect(result.remainingCredits).toBe(3);
    expect(result.decisions.find((d) => d.id === 'analysis')?.matched).toEqual(
      [],
    );
  });

  it('does not infer introductory waivers from extra business electives', () => {
    const result = plan('a', 'business', ['MGT-6311', 'MGT-8813', 'MGT-8823']);
    expect(result.completedCredits).toBe(6);
    expect(result.decisions.find((d) => d.id === 'intro')?.matched).toEqual([]);
  });

  it('distinguishes the five-credit practicum from MGT 6727 and excludes disputed 6266', () => {
    const result = plan('cy', 'policy', [
      'MGT-6727',
      'CS-6727',
      'ECE-6727',
      'PUBP-6727',
      'CS-6266',
    ]);
    expect(result.completedCredits).toBe(8);
    expect(result.decisions.find((d) => d.id === 'policy')?.matched).toEqual([
      'MGT-6727',
    ]);
    expect(result.warnings.join(' ')).toContain('CS-6266');
    expect(courses.find((course) => course.id === 'MGT-6727')?.title).toBe(
      'Privacy for Professionals',
    );
  });

  it('counts the six-credit applied practicum only once and requires earlier, completed advanced core', () => {
    const items = [...analytics, 'ISYE-6413', 'MGT-6311', 'MGT-8813'].map(
      (id) => item(id, true, id === 'MGT-6203' ? '202608' : '202602'),
    );
    items.push(
      item('MGT-6748', false, '202608'),
      item('CSE-6748', false, '202608'),
      item('ISYE-6748', false, '202608'),
    );
    const result = getProgress({ program: 'a', track: 'business', items });
    expect(result.completedCredits).toBe(30);
    expect(result.plannedCredits).toBe(6);
    expect(result.remainingCredits).toBe(0);
    expect(result.warnings.join(' ')).toContain('MGT 6203');
  });

  it('does not fill breadth with a same-track course, an outside elective, or an approval-only topic', () => {
    const result = plan('cy', 'security', [
      'CS-6262',
      'ECE-6323',
      'CS-8803-O08',
      'CS-6750',
      'INTA-6450',
    ]);
    expect(result.completedCredits).toBe(3);
    expect(result.decisions.find((d) => d.id === 'flexible')?.matched).toEqual(
      [],
    );
  });

  it('checks the lab independently of the eight completed cyber courses', () => {
    const noLab = security.filter((id) => !['CS-6264', 'CS-6265'].includes(id));
    const result = plan('cy', 'security', [...noLab, 'CS-6747'], 'CS-6727');
    expect(result.remainingCredits).toBe(3);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain('CS 6264');
  });

  it('does not count planned courses or concurrent courses as practicum prerequisites', () => {
    const items = security.map((id) =>
      item(id, id !== 'CS-6250', id === 'CS-6035' ? '202608' : '202605'),
    );
    items.push(item('CS-6727', false, '202608'));
    const result = getProgress({ program: 'cy', track: 'security', items });
    expect(result.plannedCredits).toBe(8);
    expect(result.warnings.join(' ')).toContain('CS 6035');
  });

  it('does not double-count overlapping Policy and Information Security topics', () => {
    const result = plan('cy', 'policy', [
      'CS-6239',
      'PUBP-8833',
      'ECE-8833',
      'CS-6747',
      'ECE-6747',
    ]);
    expect(result.completedCredits).toBe(6);
    expect(result.warnings).toHaveLength(3);
  });

  it('gives no credit for unknown topics, terms, off-list courses or mismatched tracks', () => {
    const items = [
      item('CS-8803'),
      item('CS-8803-O99'),
      item('CSE-6040'),
      item('CS-6515', true, '202601'),
    ];
    const result = getProgress({ program: 'cs', track: 'ml', items });
    expect(result.remainingCredits).toBe(30);
    expect(result.warnings).toHaveLength(4);
    const unknown = plan('cy', 'ml', ['CS-6035']);
    expect(unknown.decisions).toEqual([]);
    expect(unknown.remainingCredits).toBe(32);
    expect(unknown.warnings).toHaveLength(1);
  });
});
