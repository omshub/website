import { MantineProvider } from '@mantine/core';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toBlob } from 'html-to-image';
import { useAuth } from '@/context/AuthContext';
import ReviewCard from '../ReviewCard';

jest.mock('@/context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('html-to-image', () => ({ toBlob: jest.fn() }));
jest.mock('@/utils/notifications', () => ({ notifyError: jest.fn() }));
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

beforeEach(() => {
  useAuth.mockReturnValue({ user: null });
});

it.each([
  ['regular', {}],
  ['imported', { isLegacy: true }],
  ['verified', { isGTVerifiedReviewer: true }],
])(
  'shows the semester and date without status tags in a %s review and its screenshot',
  async (_, flags) => {
    render(
      <MantineProvider>
        <ReviewCard {...review} {...flags} />
      </MantineProvider>,
    );

    const card = screen.getByRole('article');
    expect(screen.getByText('SPRING 2026')).toBeVisible();
    expect(screen.getByText('2/1/2026')).toBeVisible();
    expect(card).not.toHaveTextContent(/Legacy|Imported|Verified/i);
    expect(screen.queryByRole('button', { name: /Edit|Delete/ })).toBeNull();

    toBlob.mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole('button', { name: 'Screenshot Review' }));
    await waitFor(() =>
      expect(toBlob).toHaveBeenCalledWith(card, expect.anything()),
    );
  },
);

it.each([
  ['regular', {}, 'author', true],
  ['verified', { isGTVerifiedReviewer: true }, 'author', true],
  ['imported', { isLegacy: true }, 'author', false],
  ['non-owner', {}, 'other', false],
])(
  'limits edit and delete controls by ownership and origin: %s',
  (_, flags, reviewerId, canEdit) => {
    useAuth.mockReturnValue({ user: { id: 'author' } });
    render(
      <MantineProvider>
        <ReviewCard {...review} {...flags} reviewerId={reviewerId} />
      </MantineProvider>,
    );

    const controls = screen.queryAllByRole('button', {
      name: /^(Edit|Delete) Review$/,
    });
    expect(controls).toHaveLength(canEdit ? 2 : 0);
    for (const control of controls) expect(control).toBeEnabled();
  },
);

it('keeps the full text of adjacent reviews under their own course and term', () => {
  render(
    <MantineProvider>
      <ReviewCard {...review} />
      <ReviewCard
        {...review}
        reviewId='second'
        courseId='CS-6200'
        semesterId='fa'
        body='Short review.'
      />
    </MantineProvider>,
  );

  const [first, second] = screen.getAllByRole('article');
  expect(first).toHaveAccessibleName(/CS-7646, SPRING 2026/);
  expect(first).toHaveTextContent('End of first review.');
  expect(second).toHaveAccessibleName(/CS-6200, FALL 2026/);
  expect(second).toHaveTextContent('Short review.');
});
