import { beforeAll, expect, it } from '@jest/globals';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { usePathname } from 'next/navigation';
import { NavBarMantine } from '../NavBarMantine';
import AutoBreadcrumbs from '../AutoBreadcrumbs';
import Footer from '../Footer';
import NotFound from '../../../app/not-found';
import CostEstimator from '../../../app/costs/CostEstimator';
import { syntheticSchedule } from '../../../test/fixtures/syntheticSchedule';

jest.mock('next/navigation', () => ({
  usePathname: jest.fn(),
  useRouter: jest.fn(),
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: null, loading: false }),
}));
jest.mock('@/context/MenuContext', () => ({
  useMenu: () => ({ handleLoginOpen: jest.fn() }),
}));

beforeAll(() => {
  window.matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  });
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

function expectResources(container) {
  for (const [name, href] of [
    ['Planner', '/planner'],
    ['Documents', '/documents'],
    ['Costs', '/costs'],
  ]) {
    const link = within(container).getByRole('link', { name });
    expect(link).toHaveAttribute('href', href);
    expect(link.tabIndex).toBe(0);
    if (href === '/planner') {
      expect(link.relList.contains('noreferrer')).toBe(true);
    }
  }
}

it.each([
  ['/planner', 'Planner'],
  ['/documents', 'Documents'],
  ['/costs', 'Costs'],
])(
  'keeps header, mobile drawer and footer local on %s',
  async (path, label) => {
    usePathname.mockReturnValue(path);
    render(
      <MantineProvider>
        <NavBarMantine />
        <AutoBreadcrumbs />
        <Footer />
      </MantineProvider>,
    );
    expectResources(screen.getByRole('navigation', { name: 'Main' }));
    const current = within(screen.getByRole('navigation', { name: 'Main' }));
    expect(current.getByRole('link', { name: label })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expectResources(screen.getByRole('contentinfo'));
    const trail = within(
      screen.getByRole('navigation', { name: 'Breadcrumb' }),
    );
    expect(trail.getByRole('link', { name: 'Home' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(trail.getByText(label)).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Change theme' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /GitHub/ })).toBeNull();
    const menu = screen.getByRole('button', { name: 'Open navigation menu' });
    menu.focus();
    expect(menu).toHaveFocus();
    fireEvent.click(menu);
    const drawer = await screen.findByRole('dialog');
    expectResources(drawer);
    expect(within(drawer).getByRole('link', { name: label })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(
      within(drawer).getByRole('button', { name: 'Close menu' }),
    ).toBeEnabled();
    for (const choice of ['Dark theme', 'Light theme', 'System theme']) {
      const toggle = within(drawer).getByRole('button', { name: choice });
      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-pressed', 'true');
      expect(within(drawer).getAllByRole('button', { pressed: true })).toEqual([
        toggle,
      ]);
    }
    expect(
      within(drawer).getByRole('link', { name: 'Schedule' }),
    ).toHaveAttribute('href', '/schedule');
    await waitFor(() => expect(drawer).toBeVisible());
    expect(
      within(drawer).getByRole('button', { name: 'Sign In' }),
    ).toBeVisible();
    for (const link of document.querySelectorAll('a')) {
      expect(link.origin).toBe(location.origin);
      expect(link.target).toBe('');
      if (path === '/planner' || link.pathname === '/planner') {
        expect(link.relList.contains('noreferrer')).toBe(true);
      }
    }
  },
);

it('keeps the same navigation controls when leaving and returning to student tools', async () => {
  function navigation(path) {
    usePathname.mockReturnValue(path);
    return (
      <MantineProvider>
        <NavBarMantine />
        <AutoBreadcrumbs />
      </MantineProvider>
    );
  }

  const { rerender } = render(navigation('/documents'));
  for (const [path, label] of [
    ['/recents', 'Recent Reviews'],
    ['/costs', 'Costs'],
    ['/about', 'About'],
  ]) {
    rerender(navigation(path));
    const banner = within(screen.getByRole('banner'));
    expect(banner.getByRole('button', { name: /^Search courses / })).toBeEnabled();
    expect(banner.queryByRole('button', { name: /GitHub/ })).toBeNull();
    expect(banner.getByRole('link', { current: 'page' })).toHaveAttribute(
      'href',
      path,
    );
    const trail = within(screen.getByRole('navigation', { name: 'Breadcrumb' }));
    expect(trail.getByText(label)).toHaveAttribute('aria-current', 'page');
    expect(trail.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  }

  fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
  const drawer = within(
    await screen.findByRole('dialog', { name: 'Navigation' }),
  );
  expect(drawer.getByRole('button', { name: 'Search courses' })).toBeEnabled();
  expect(drawer.getByRole('link', { current: 'page' })).toHaveAttribute(
    'href',
    '/about',
  );
  expect(drawer.getByRole('button', { name: 'Sign In' })).toBeEnabled();
});

it('announces the theme chosen in the desktop menu when it reopens', async () => {
  usePathname.mockReturnValue('/documents');
  render(
    <MantineProvider>
      <NavBarMantine />
    </MantineProvider>,
  );
  const trigger = screen.getByRole('button', { name: 'Change theme' });
  fireEvent.click(trigger);
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Dark' }));
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  fireEvent.click(trigger);
  const current = await screen.findByRole('menuitem', {
    name: 'Dark, current theme',
  });
  await waitFor(() => expect(current).toBeVisible());
  fireEvent.click(screen.getByRole('menuitem', { name: 'System' }));
});

it.each([
  ['/schedule', 'Planner', '/planner'],
  ['/costs', 'Plan a course load', '/planner'],
  ['/planner', 'Costs', '/costs'],
  ['/planner', 'Documents', '/documents'],
])('uses native navigation from %s via %s', (from, name, href) => {
  usePathname.mockReturnValue(from);
  render(
    <MantineProvider>
      {from === '/costs' ? (
        <CostEstimator terms={syntheticSchedule.terms} initialTerm='203202' />
      ) : (
        <NavBarMantine />
      )}
    </MantineProvider>,
  );
  const link = screen.getByRole('link', { name });
  expect(link).toHaveAttribute('href', href);
  expect(link.relList.contains('noreferrer')).toBe(true);
  let intercepted;
  document.addEventListener(
    'click',
    (event) => {
      intercepted = event.defaultPrevented;
      event.preventDefault();
    },
    { once: true },
  );
  fireEvent.click(link);
  expect(intercepted).toBe(false);
});

it('keeps community links on other pages and offers resources on a missing page', async () => {
  usePathname.mockReturnValue('/missing');
  render(
    <MantineProvider>
      <NavBarMantine />
      <main>
        <NotFound />
      </main>
      <Footer />
    </MantineProvider>,
  );
  expectResources(screen.getByRole('main'));
  const footer = within(screen.getByRole('contentinfo'));
  expect(footer.getAllByRole('link', { name: 'GitHub' })[0]).toHaveAttribute(
    'href',
    'https://github.com/omshub',
  );
  fireEvent.click(footer.getByRole('button', { name: 'GitHub & reports' }));
  const menu = within(await screen.findByRole('menu'));
  for (const [name, target] of [
    ['View Repository', ''],
    ['Report a Bug', 'issues/new?template=bug_report.yml'],
    ['Request a Feature', 'issues/new?template=feature_request.yml'],
    ['Report Course Data Issue', 'issues/new?template=course_data.yml'],
    ['Flag Inappropriate Review', 'issues/new?template=flag_review.yml'],
  ]) {
    const link = menu.getByRole('menuitem', { name });
    expect(link.href).toBe(`https://github.com/omshub/website/${target}`);
    expect(link.relList.contains('noreferrer')).toBe(true);
  }
  expect(screen.getByText('Community')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute(
    'href',
    '/privacy',
  );
});
