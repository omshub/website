import { MantineProvider } from '@mantine/core';
import { render, screen } from '@testing-library/react';
import ReviewCard from '../ReviewCard';

jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
jest.mock('react-markdown', () => ({
  __esModule: true,
  default: ({ children }) => <p>{children}</p>,
}));
jest.mock('remark-gfm', () => ({}));
jest.mock('rehype-raw', () => ({}));

const review = {
  reviewId: 'first',
  courseId: 'CS-7646',
  year: 2026,
  semesterId: 'sp',
  created: Date.UTC(2026, 1, 1),
  body: `${'Long paragraph. '.repeat(200)}End of first review.`,
  workload: 12,
  difficulty: 3,
  overall: 4,
  reviewerId: '',
};

it('keeps the full text of adjacent reviews under their own course and term', () => {
  render(
    <MantineProvider>
      <ReviewCard {...review} />
      <ReviewCard
        {...review}
        reviewId="second"
        courseId="CS-6200"
        semesterId="fa"
        body="Short review."
      />
    </MantineProvider>
  );

  const [first, second] = screen.getAllByRole('article');
  expect(first).toHaveAccessibleName(/CS-7646, SPRING 2026/);
  expect(first).toHaveTextContent('End of first review.');
  expect(second).toHaveAccessibleName(/CS-6200, FALL 2026/);
  expect(second).toHaveTextContent('Short review.');
});
