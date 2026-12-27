import 'server-only';
import { readCourseData } from './courseDataSource';
import {
  type StudentGuides,
  type TuitionHistory,
  type TuitionSchedule,
  studentGuidesFile,
  tuitionFile,
  tuitionHistoryFile,
} from './studentResourceFields';

export type { StudentGuides, TuitionHistory, TuitionSchedule };

export async function loadStudentGuides(): Promise<StudentGuides> {
  const result = await readCourseData(studentGuidesFile.path);
  if (result.status !== 200) throw new Error('Student guides unavailable');
  return result.data as StudentGuides;
}

export async function loadTuition(): Promise<TuitionSchedule> {
  const result = await readCourseData(tuitionFile.path);
  if (result.status !== 200) throw new Error('Tuition unavailable');
  return result.data as TuitionSchedule;
}

export async function loadTuitionHistory(): Promise<TuitionHistory> {
  const result = await readCourseData(tuitionHistoryFile.path);
  if (result.status !== 200) throw new Error('Tuition history unavailable');
  return result.data as TuitionHistory;
}
