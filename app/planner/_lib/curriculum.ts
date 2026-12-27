import { type CourseId, freeElectives } from './courses';

export type ProgramId = 'cs' | 'a' | 'cy';

export interface Requirement {
  id: string;
  label: string;
  required: number;
  options: readonly string[];
  note?: string;
}

export interface Track {
  id: string;
  name: string;
  notes: readonly string[];
  requirements: readonly Requirement[];
}

export interface Program {
  id: ProgramId;
  name: string;
  credits: number;
  tracks: readonly Track[];
  notes: readonly string[];
  source: string;
}

function choose(
  id: string,
  label: string,
  required: number,
  options: readonly CourseId[],
  note?: string,
): Requirement {
  return { id, label, required, options, note };
}

function free(required: number): Requirement {
  return {
    id: 'free',
    label: 'Free electives',
    required,
    options: freeElectives,
    note: 'At most 6 credits outside CS and CSE across the whole degree.',
  };
}

const algorithms = choose('algorithms', 'Graduate algorithms', 1, ['CS-6515']);
const design = ['CS-6300', 'CS-6515'] as const;
const ai = [
  'CS-6476',
  'CS-6601',
  'CS-7637',
  'CS-7641',
  'CS-7643',
  'CS-7650',
] as const;
const systems = [
  'CS-6210',
  'CS-6250',
  'CS-6290',
  'CS-6300',
  'CS-6400',
] as const;
const perception = [
  'CS-6475',
  'CS-6476',
  'CS-7639',
  'CS-7650',
  'CS-7711',
] as const;
const graphics = ['CS-6457', 'CS-6491', 'CS-7496'] as const;
const evaluation = ['CS-6435', 'CS-6457', 'CS-6460', 'CS-6795'] as const;
const interactive = ['CS-6440', 'CS-7632', 'CS-7711'] as const;

// Only bold (online) choices on the six OMSCS specialization pages.
const computerScience: Program = {
  id: 'cs',
  name: 'Computer Science',
  credits: 30,
  source:
    'Georgia Tech OMSCS Degree Requirements, Current Courses, six Specializations and MSCS Catalog. Checked Dec 27, 2026.',
  notes: [
    'Coursework option. Earn B or better in the specialization and C or better in free electives. You need a 3.0 GPA.',
    'Complete two foundational courses with B or better in your first 12 months. Seminars do not count.',
    'Online lists differ from some Catalog entries. Confirm your catalog year and special topics with advising.',
  ],
  tracks: [
    {
      id: 'ai',
      name: 'Artificial Intelligence',
      notes: [
        'Formerly Interactive Intelligence. Extra core courses can count as specialization electives.',
      ],
      requirements: [
        choose('design', 'Algorithms and design', 1, design),
        choose('ai', 'Artificial intelligence core', 2, ai),
        choose('electives', 'AI electives', 2, [
          ...design,
          ...ai,
          'CS-7632',
          'CS-6440',
          'CS-6460',
          'CS-6603',
          'CS-6750',
          'CS-6795',
        ]),
        free(5),
      ],
    },
    {
      id: 'systems',
      name: 'Computing Systems',
      notes: [
        'Extra core courses count as systems electives. For other CS 8803 topics, confirm the instructor meets the School of Computer Science faculty rule.',
      ],
      requirements: [
        algorithms,
        choose('systems', 'Systems core', 2, systems),
        choose('electives', 'Systems electives', 3, [
          ...systems,
          'CS-6035',
          'CS-6200',
          'CS-6211',
          'CS-6238',
          'CS-6260',
          'CS-6261',
          'CS-6262',
          'CS-6263',
          'CS-6264',
          'CS-6291',
          'CS-6310',
          'CS-6340',
          'CS-6422',
          'CS-6675',
          'CS-6747',
          'CS-7210',
          'CS-7280',
          'CS-7295',
          'CS-7400',
          'CSE-6220',
          'CS-8803-O08',
        ]),
        free(4),
      ],
    },
    {
      id: 'robotics',
      name: 'Computational Perception and Robotics',
      notes: [
        'Take at least one elective in each area. CS 7638 is the only robotics choice listed online.',
      ],
      requirements: [
        algorithms,
        choose('ai', 'AI or machine learning', 1, ['CS-6601', 'CS-7641']),
        choose('robotics', 'Robotics', 1, ['CS-7638']),
        choose('perception', 'Perception', 2, perception),
        free(5),
      ],
    },
    {
      id: 'graphics',
      name: 'Computer Graphics',
      notes: [],
      requirements: [
        algorithms,
        choose('graphics', 'Graphics core', 1, graphics),
        choose('electives', 'Graphics electives', 3, [
          ...graphics,
          'CS-6475',
          'CS-6476',
        ]),
        free(5),
      ],
    },
    {
      id: 'hci',
      name: 'Human-Computer Interaction',
      notes: [
        'CS 7470 fills the online core, so it cannot also fill an interactive technology elective.',
      ],
      requirements: [
        choose('core', 'HCI core', 2, ['CS-6750', 'CS-7470']),
        choose('design', 'Design and evaluation', 1, evaluation),
        choose('interactive', 'Interactive technology', 1, interactive),
        choose('electives', 'Either HCI area', 1, [
          ...evaluation,
          ...interactive,
        ]),
        free(5),
      ],
    },
    {
      id: 'ml',
      name: 'Machine Learning',
      notes: [
        'The online specialization requires at least one third of graded content in each ML elective to cover machine learning.',
      ],
      requirements: [
        algorithms,
        choose('ml', 'Machine learning core', 1, ['CS-7641']),
        choose('electives', 'Machine learning electives', 3, [
          'CS-6476',
          'CS-6601',
          'CS-6603',
          'CS-7280',
          'CS-7632',
          'CS-7637',
          'CS-7642',
          'CS-7643',
          'CS-7646',
          'CS-7650',
          'CSE-6242',
          'CSE-6250',
          'ISYE-6420',
        ]),
        free(5),
      ],
    },
  ],
};

const analyticsCore = [
  choose('intro', 'Introductory core', 3, [
    'CSE-6040',
    'ISYE-6501',
    'MGT-6201',
  ]),
  choose('advanced', 'Advanced core', 2, ['CSE-6242', 'MGT-6203']),
];
const stats = [
  'ISYE-6402',
  'ISYE-6413',
  'ISYE-6414',
  'ISYE-6420',
  'ISYE-6525',
  'ISYE-7406',
] as const;
const statistics = choose('statistics', 'Statistics', 2, [
  ...stats,
  'ISYE-6740',
]);
const operationsCourses = ['ISYE-6644', 'ISYE-6650', 'ISYE-6669'] as const;
const operations = choose(
  'operations',
  'Operations research',
  1,
  operationsCourses,
);
const computational = [
  'CS-6400',
  'CS-6601',
  'CS-6750',
  'CS-7280',
  'CS-7637',
  'CS-7642',
  'CS-7643',
  'CS-7646',
  'CSE-6250',
  'CSE-6742',
  'CSE-8803-ANLP',
  'MGT-6033',
] as const;
const analyticsPracticum = choose(
  'practicum',
  'Applied analytics practicum',
  1,
  ['ISYE-6748', 'MGT-6748', 'CSE-6748'],
  '6 credits. Permit required after eight courses, including both advanced core courses in earlier terms. Confirm the registration prefix for your track.',
);

const analytics: Program = {
  id: 'a',
  name: 'Analytics',
  credits: 36,
  source:
    'Georgia Tech Professional Education OMS Analytics Curriculum, curriculum grid and Analytics MS Catalog. Checked Dec 27, 2026.',
  notes: [
    'The standard plan excludes waivers. Each approved introductory opt-out requires a replacement elective, not fewer credits.',
    'The practicum needs a permit. This plan does not verify permission or prerequisites.',
    'The online grid includes choices missing from the overview. Confirm course access and practicum approval with the program.',
  ],
  tracks: [
    {
      id: 'tools',
      name: 'Analytical Tools',
      notes: [],
      requirements: [
        ...analyticsCore,
        statistics,
        operations,
        choose('track', 'Analytical tools electives', 2, [
          'CS-7280',
          ...stats,
          'ISYE-6740',
          ...operationsCourses,
        ]),
        analyticsPracticum,
      ],
    },
    {
      id: 'business',
      name: 'Business Analytics',
      notes: [],
      requirements: [
        ...analyticsCore,
        statistics,
        operations,
        choose('track', 'Business analytics electives', 2, [
          'MGT-6033',
          'MGT-6059',
          'MGT-6311',
          'MGT-6655',
          'MGT-6727',
          'MGT-8813',
          'MGT-8823',
          'PUBP-6725',
        ]),
        analyticsPracticum,
      ],
    },
    {
      id: 'computational',
      name: 'Computational Data Analytics',
      notes: [
        'Take two statistics and two track electives. ISYE 6740 is required and fills one slot in either group, not both.',
      ],
      requirements: [
        ...analyticsCore,
        operations,
        choose('analysis', 'Computational data analysis', 1, ['ISYE-6740']),
        choose('statistics', 'Statistics', 1, stats),
        choose('track', 'Computational elective', 1, computational),
        choose('either', 'Statistics or computational elective', 1, [
          ...stats,
          ...computational,
        ]),
        analyticsPracticum,
      ],
    },
  ],
};

const cyberCore = choose('core', 'Interdisciplinary core', 2, [
  'CS-6035',
  'PUBP-6725',
]);
const security = ['CS-6260', 'CS-6238', 'CS-6262'] as const;
const labs = ['CS-6264', 'CS-6265'] as const;
const securityElectives = [
  'CS-6210',
  'CS-6239',
  'CS-6250',
  'CS-6261',
  ...labs,
  'CS-6300',
  'CS-6400',
  'CS-6747',
] as const;
const physical = ['ECE-6320', 'ECE-6374', 'ECE-6770', 'ECE-8823'] as const;
const physicalElectives = [
  'ECE-6323',
  'ECE-6747',
  'ECE-8833',
  'ECE-8843',
] as const;
const policy = [
  'INTA-6103',
  'INTA-6450',
  'MGT-6727',
  'PUBP-6501',
  'PUBP-6502',
  'PUBP-8803-IR',
  'PUBP-6540',
  'PUBP-8823',
  'PUBP-8833',
  'PUBP-8813',
] as const;
const outsidePolicy = ['PUBP-6501', 'PUBP-6502', 'PUBP-6540'] as const;
const outsidePhysical = ['ECE-6320', 'ECE-6374', 'ECE-6770'] as const;
const cyberPracticum = choose(
  'practicum',
  'Cybersecurity practicum',
  1,
  ['CS-6727', 'ECE-6727', 'PUBP-6727'],
  '5 credits. Complete the interest survey and obtain a permit. Finish eight courses with C or better, including the core, before enrolling.',
);

function flexible(options: readonly CourseId[]) {
  return choose(
    'flexible',
    'Outside-track core',
    1,
    options,
    'Choose a required course from another track. The Catalog specifies CS, ECE or PUBP at the 6000 level. Confirm exceptions before counting them.',
  );
}

const cybersecurity: Program = {
  id: 'cy',
  name: 'Cybersecurity',
  credits: 32,
  source:
    'Georgia Tech Professional Education OMS Cybersecurity Curriculum, curriculum grid and Cybersecurity MS Catalog. Checked Dec 27, 2026.',
  notes: [
    'You need letter grades of C or better and a 3.0 GPA. This plan does not verify permits, prerequisites or registration access.',
    'Outside-track choices follow both the online grid and the Catalog subject and level rules. Confirm other options with advising.',
    'The grid and Catalog list practicum 6727. The overview lists 6266 instead. Verify the course number and prefix before registering.',
  ],
  tracks: [
    {
      id: 'security',
      name: 'Information Security',
      notes: [
        'The online program requires CS 6264 or CS 6265 before the practicum. CS 6747 counts here only as an elective.',
        'Electives follow the online grid. Ask about other graduate CS courses. CS 8803 requires coordinator approval.',
      ],
      requirements: [
        cyberCore,
        choose('security', 'Information security core', 3, security),
        choose('lab', 'Information security lab', 1, labs),
        flexible([...outsidePhysical, ...outsidePolicy]),
        choose(
          'electives',
          'Information security electives',
          2,
          securityElectives,
        ),
        cyberPracticum,
      ],
    },
    {
      id: 'physical',
      name: 'Cyber-Physical Systems',
      notes: [
        'The online grid lists four required courses. It identifies ECE 6747 as malware analysis and ECE 8833 as enterprise cybersecurity. Confirm the exact topics.',
      ],
      requirements: [
        cyberCore,
        choose('physical', 'Cyber-physical systems core', 4, physical),
        flexible([...security, ...labs, ...outsidePolicy]),
        choose(
          'electives',
          'Cyber-physical systems electives',
          2,
          physicalElectives,
        ),
        cyberPracticum,
      ],
    },
    {
      id: 'policy',
      name: 'Policy',
      notes: [
        'The grid allows CS 6750 for the Policy flexible core only. It lists PUBP 6540 for Public Policy for the Digital World, not 6450 as on the overview.',
        'The overview also lists PUBP 8813 for Human Dimension in Cybersecurity. Confirm this topic with advising.',
      ],
      requirements: [
        cyberCore,
        choose('policy', 'Policy core', 4, policy),
        flexible([...security, ...labs, ...outsidePhysical, 'CS-6750']),
        choose(
          'electives',
          'Electives from any track',
          2,
          [
            ...policy,
            ...security,
            ...securityElectives,
            ...physical,
            ...physicalElectives,
            'INTA-6742',
          ],
          'Select two additional courses. A course used for the core cannot count again.',
        ),
        cyberPracticum,
      ],
    },
  ],
};

export const programs: Record<ProgramId, Program> = {
  cs: computerScience,
  a: analytics,
  cy: cybersecurity,
};
