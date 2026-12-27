/** @jest-environment-options {"customExportConditions":["node","node-addons"]} */

import { afterEach, beforeEach, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { usePathname } from 'next/navigation';
import DocumentBoundary from '../analytics/DocumentBoundary';

jest.mock('next/navigation', () => ({ usePathname: jest.fn() }));
jest.mock('next/script', () => ({
  __esModule: true,
  default: ({ id, strategy }) => <script id={id} data-strategy={strategy} />,
}));

const mockImports = jest.fn();
jest.mock('@vercel/analytics/next', () => {
  mockImports('analytics');
  return { Analytics: () => <span>Page views</span> };
});
jest.mock('@vercel/speed-insights/next', () => {
  mockImports('speed');
  return { SpeedInsights: () => <span>Speed insights</span> };
});
jest.mock('@next/third-parties/google', () => {
  mockImports('google');
  return { GoogleAnalytics: ({ gaId }) => <span>{gaId}</span> };
});

beforeEach(() => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    NEXT_PUBLIC_CLARITY_ID: 'test-replay',
    NEXT_PUBLIC_GA_ID: 'test-google',
  });
});

afterEach(() => jest.restoreAllMocks());

function page(path, content) {
  usePathname.mockReturnValue(path);
  return <DocumentBoundary vercel>{content}</DocumentBoundary>;
}

it('serves the planner directly without replay or analytics imports', () => {
  const planner = page('/planner', <main>My courses</main>);
  expect(renderToStaticMarkup(planner)).toBe('<main>My courses</main>');
  const { container } = render(planner);
  expect(screen.getByText('My courses')).toBeVisible();
  expect(container.querySelector('script')).toBeNull();
  expect(mockImports).not.toHaveBeenCalled();
});

it('retains public trackers but never mounts a plan in a tracked document', async () => {
  const publicPage = page('/schedule', <main>Course schedule</main>);
  expect(renderToStaticMarkup(publicPage)).toContain('beforeInteractive');
  const { container, rerender } = render(publicPage);
  expect(await screen.findByText('Page views')).toBeVisible();
  expect(screen.getByText('Speed insights')).toBeVisible();
  expect(screen.getByText('test-google')).toBeVisible();
  expect(container.querySelector('#microsoft-clarity')).not.toBeNull();

  const Plan = jest.fn(() => <main>Private course plan</main>);
  rerender(page('/planner', <Plan />));
  expect(Plan).not.toHaveBeenCalled();
  rerender(page('/schedule', <main>Course schedule</main>));
  expect(screen.getByText('Course schedule')).toBeVisible();
});

it('does not start a recorder when leaving or restoring a planner document', () => {
  const { container, rerender } = render(page('/planner/', 'My courses'));
  rerender(page('/about', 'About'));
  expect(container).toBeEmptyDOMElement();
  rerender(page('/planner/', 'My courses'));
  expect(screen.getByText('My courses')).toBeVisible();
  expect(container.querySelector('script')).toBeNull();
});
