import { formerIds } from '../planner/_lib/courses';
import { programs, type ProgramId } from '../planner/_lib/curriculum';

// Build this on the server so both catalog loaders receive only IDs, not the planner.
function indexCoursePrograms() {
  // Spring 2027 OSCAR lists these exact catalog topics under OAN and OCY.
  // A shared number does not make sibling topics eligible for the same program.
  const index: Record<string, ProgramId[]> = {
    'CSE-8803': ['a'],
    'ECE-8803': ['cy'],
  };
  for (const { id, tracks } of Object.values(programs)) {
    for (const track of tracks) {
      for (const { options } of track.requirements) {
        // OMSCS free electives include its complete current course list.
        for (const courseId of options) {
          const ids = (index[courseId] ??= []);
          if (!ids.includes(id)) ids.push(id);
        }
      }
    }
  }
  for (const [former, current] of Object.entries(formerIds)) {
    if (index[current]) index[former] = index[current];
  }
  return index;
}

export const coursePrograms = indexCoursePrograms();
