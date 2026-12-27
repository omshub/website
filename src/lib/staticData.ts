import 'server-only';
import type {
  TPayloadCoursesDataStatic,
  TPayloadCoursesDataDynamic,
} from '@/lib/types';
import { readCourseData } from './courseDataSource';
import { readCourseFile } from './courseDataFile';
import { globalStats } from './courseDataFields';

export async function getCoursesDataStatic(): Promise<TPayloadCoursesDataStatic> {
  const result = await readCourseData('static/courses.json');
  if (result.status !== 200) throw new Error('Course catalog unavailable');
  return result.data as TPayloadCoursesDataStatic;
}

export async function getCourseStats(): Promise<TPayloadCoursesDataDynamic> {
  const result = await readCourseData('static/course-stats.json');
  return (
    result.status === 200 ? result.data : {}
  ) as TPayloadCoursesDataDynamic;
}

export interface GlobalStats {
  hoursSuffered: number;
  semesterWeeks: {
    spring: number;
    fall: number;
    summer: number;
  };
}

export async function getGlobalStats(): Promise<GlobalStats | null> {
  if (process.env.VERCEL_ENV !== 'production') return null;
  const result = await readCourseFile({
    path: 'static/global-stats.json',
    project: globalStats,
    ttl: 300,
  }).catch(() => null);
  return result?.status === 200 ? (result.data as GlobalStats) : null;
}
