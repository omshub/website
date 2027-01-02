import { type CourseId, formerIds } from '../planner/_lib/courses';
import { programs, type ProgramId } from '../planner/_lib/curriculum';
import type { Specialization, SpecializationMap } from './specializations';

// Saved Schedule selections use catalog IDs, which differ from planner slugs.
const analyticsElectives = ['statistics', 'operations', 'track', 'either'];
const tracks: Record<string, { id: string; electives: string[] }> = {
  ai: { id: 'cs:ai', electives: ['electives'] },
  systems: { id: 'cs:cs', electives: ['electives'] },
  robotics: { id: 'cs:cpr', electives: ['robotics', 'perception'] },
  graphics: { id: 'cs:cg', electives: ['electives'] },
  hci: { id: 'cs:hci', electives: ['design', 'interactive', 'electives'] },
  ml: { id: 'cs:ml', electives: ['electives'] },
  tools: { id: 'a:at', electives: analyticsElectives },
  business: { id: 'a:ba', electives: analyticsElectives },
  computational: { id: 'a:cda', electives: analyticsElectives },
  security: { id: 'cy:is', electives: ['electives'] },
  physical: { id: 'cy:cps', electives: ['electives'] },
  policy: { id: 'cy:pol', electives: ['electives'] },
};

// A shared special-topics number does not make sibling topics eligible.
const catalogIds: Record<string, CourseId> = {
  ...formerIds,
  'CSE-8803': 'CSE-8803-ANLP',
  'PUBP-8803-OCY': 'PUBP-8803-IR',
  'PUBP-8813-OCY': 'PUBP-8813',
};

// Only these projections cross the server/client boundary, not the planner.
function indexCurriculum() {
  const aliases: Record<string, string[]> = {};
  for (const [catalogId, id] of Object.entries(catalogIds)) {
    (aliases[id] ??= []).push(catalogId);
  }
  // OSCAR offers Cybersecurity of Drones under OCY, outside the named tracks.
  const coursePrograms: Record<string, ProgramId[]> = { 'ECE-8803': ['cy'] };
  const courseSpecializations: SpecializationMap = {};
  for (const program of Object.values(programs)) {
    for (const track of program.tracks) {
      const { id, electives } = tracks[track.id];
      const coreCourses: NonNullable<Specialization['coreCourses']> = [];
      const electiveIds = new Set<string>();
      for (const requirement of track.requirements) {
        for (const courseId of requirement.options) {
          const ids = (coursePrograms[courseId] ??= []);
          if (!ids.includes(program.id)) ids.push(program.id);
        }
        if (requirement.id === 'free') continue;
        const courseIds = requirement.options.flatMap((courseId) =>
          aliases[courseId] ? [courseId, ...aliases[courseId]] : courseId,
        );
        if (electives.includes(requirement.id)) {
          for (const courseId of courseIds) electiveIds.add(courseId);
        } else {
          coreCourses.push({
            name: requirement.label,
            pickCount: requirement.required,
            courseIds,
          });
        }
      }
      courseSpecializations[id] = {
        specializationId: id,
        programId: program.id,
        name: track.name,
        coreCourses,
        electiveCourseIds: [...electiveIds],
      };
    }
  }
  for (const [catalogId, id] of Object.entries(catalogIds)) {
    if (coursePrograms[id]) coursePrograms[catalogId] = coursePrograms[id];
  }
  return { coursePrograms, courseSpecializations };
}

export const { coursePrograms, courseSpecializations } = indexCurriculum();
