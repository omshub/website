import type { Review } from '@/lib/types';
import { student } from './student';

export const review = {
  reviewId: 'CS-7637-2024-3-1734264000000',
  courseId: 'CS-7637',
  reviewerId: student.id,
  year: 2024,
  semesterId: 'fa',
  created: Date.UTC(2024, 11, 15, 12),
  modified: null,
  isLegacy: false,
  isGTVerifiedReviewer: true,
  body: 'The weekly readings helped me plan each project. I spent most of my time testing the agent against new problems.',
  workload: 15,
  difficulty: 3,
  overall: 4,
  upvotes: 0,
  downvotes: 0,
} satisfies Review;
