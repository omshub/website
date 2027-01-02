import {
  getDisplayedScheduleSections,
  getGroupedScheduleSections,
} from './ScheduleContent';

describe('ScheduleContent', () => {
  it('excludes unrelated courses when a specialization filter is selected', () => {
    const sections = [
      { courseId: 'CS-6515', crn: '1' },
      { courseId: 'CS-6601', crn: '2' },
      { courseId: 'CS-6200', crn: '3' },
    ];

    const grouped = getGroupedScheduleSections(
      sections as never,
      {
        specializationId: 'cs:ai',
        name: 'Artificial Intelligence',
        programId: 'cs',
      },
      new Set(['CS-6515']),
      new Set(['CS-6601']),
    );

    expect(grouped.core).toEqual([sections[0]]);
    expect(grouped.electives).toEqual([sections[1]]);
    expect(grouped.freeElectives).toEqual([]);
  });

  it('counts only displayed specialization rows', () => {
    const grouped = {
      all: [],
      core: [{ courseId: 'CS-6515', crn: '1' }],
      electives: [{ courseId: 'CS-6601', crn: '2' }],
      freeElectives: [],
    };

    expect(getDisplayedScheduleSections(grouped as never)).toEqual([
      grouped.core[0],
      grouped.electives[0],
    ]);
  });
});
