import type { Program } from '../costs/pricing';

export interface Specialization {
  specializationId: string;
  name: string;
  programId: string;
  coreCourses?: { name: string; pickCount: number; courseIds: string[] }[];
  electiveCourseIds?: string[];
}
export type SpecializationMap = Record<string, Specialization>;

export function mergeSpecializations(
  curriculum: SpecializationMap,
  published: SpecializationMap,
): SpecializationMap {
  const tracks = { ...curriculum };
  for (const spec of Object.values(published)) {
    // Older catalogs list some track names without any course membership.
    if (
      spec.coreCourses?.some((group) => group.courseIds.length) ||
      spec.electiveCourseIds?.length
    ) {
      tracks[spec.specializationId] = spec;
    }
  }
  return tracks;
}

export function resolveSpecialization(
  specializations: SpecializationMap,
  program: Program | 'all',
  id: string | null,
) {
  if (!id || !Object.hasOwn(specializations, id)) return null;
  const spec = specializations[id];
  return program === 'all' || spec.programId === program ? spec : null;
}

export function getSpecializationCourses(spec: Specialization | null) {
  const coreCourseIds = new Set<string>();
  const electiveCourseIds = new Set(spec?.electiveCourseIds);
  for (const group of spec?.coreCourses ?? []) {
    for (const id of group.courseIds) {
      coreCourseIds.add(id);
      electiveCourseIds.delete(id);
    }
  }
  return { coreCourseIds, electiveCourseIds };
}
