import 'server-only';
import { readCourseData } from './courseDataSource';
import { createCompareService } from './compareAggregation';
import { getPublicReviewCompareRows } from './supabase/publicReviews';

const compareService = createCompareService({
  readCourseData: (path) => readCourseData(path),
  readReviewRows: (courseIds) => getPublicReviewCompareRows(courseIds),
});

export const loadStrictCompare = compareService.loadStrict;
export const loadLegacyCompareSelection = compareService.loadLegacySelection;
