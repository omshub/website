import { MantineProvider } from '@mantine/core';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import TipTapEditor from '@/components/TipTapEditor';

jest.mock(
  '@tabler/icons-react',
  () => new Proxy({}, { get: () => () => null }),
);
jest.mock('lowlight', () => ({
  common: {},
  createLowlight: () => ({
    highlight: jest.fn(),
    highlightAuto: jest.fn(),
    listLanguages: jest.fn(),
  }),
}));

it('exposes the editable review, tracks formatting and returns focus without losing the draft', async () => {
  // jsdom has no layout; ProseMirror measures the selection after formatting.
  Object.assign(Range.prototype, {
    getClientRects: () => [],
    getBoundingClientRect: () => new DOMRect(),
  });
  const onChange = jest.fn();
  const editor = (scheme: 'dark' | 'light') => (
    <MantineProvider env='test' forceColorScheme={scheme}>
      <TipTapEditor initialValue='<p>Course notes</p>' onChange={onChange} />
    </MantineProvider>
  );
  const { rerender } = render(editor('light'));
  const review = await screen.findByRole('textbox', { name: 'Your review' });
  act(() => review.focus());
  expect(review).toHaveFocus();
  const color = screen.getByRole('button', { name: 'Text Color' });
  fireEvent.click(color);
  expect(color).toHaveAttribute('aria-expanded', 'true');
  expect(await screen.findByRole('button', { name: 'Blue' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Reset Color' }));
  expect(color).toHaveAttribute('aria-expanded', 'false');
  const link = screen.getByRole('button', { name: /Add Link/ });
  fireEvent.click(link);
  expect(link).toHaveAttribute('aria-expanded', 'true');
  const url = await screen.findByRole('textbox', { name: 'Link URL' });
  await waitFor(() => expect(url).toHaveFocus());
  await act(async () => {
    const frame = Promise.withResolvers<number>();
    requestAnimationFrame(frame.resolve);
    await frame.promise;
  });
  expect(url).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(link).toHaveAttribute('aria-expanded', 'false');
  const heading = screen.getByRole('button', { name: 'Heading 2' });
  act(() => heading.focus());
  fireEvent.click(heading);
  await waitFor(() => expect(heading).toHaveAttribute('aria-pressed', 'true'));
  expect(onChange).toHaveBeenCalledWith(
    expect.stringContaining('<h2>Course notes</h2>'),
  );
  await waitFor(() => expect(review).toHaveFocus());
  rerender(editor('dark'));
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
    'Course notes',
  );
  expect(heading).toHaveAttribute('aria-pressed', 'true');
  const undo = screen.getByRole('button', { name: /Undo/ });
  expect(undo).toBeEnabled();
  act(() => undo.focus());
  fireEvent.click(undo);
  await waitFor(() => expect(heading).toHaveAttribute('aria-pressed', 'false'));
  expect(onChange).toHaveBeenLastCalledWith('<p>Course notes</p>');
  await waitFor(() => expect(review).toHaveFocus());
});
