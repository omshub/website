import { fireEvent, render, screen, within } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { useAuth } from '@/context/AuthContext';
import { PrivatePlanProvider } from '@/context/PrivatePlanAccess';
import { NavBarMantine } from '../NavBarMantine';

jest.mock('next/navigation', () => ({ usePathname: () => '/user/reviews' }));
jest.mock('@/context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('@/context/MenuContext', () => ({ useMenu: () => ({}) }));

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

afterEach(() => jest.restoreAllMocks());

it.each(['Account menu', 'Open navigation menu'])(
  'omits private plan links in preview: %s',
  async (name) => {
    useAuth.mockReturnValue({ user: { id: 'student', is_anonymous: false } });
    render(
      <MantineProvider>
        <NavBarMantine />
      </MantineProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name }));
    await screen.findByText('My Reviews');
    expect(screen.queryByText('My Plans')).toBeNull();
  },
);

it.each(['desktop', 'mobile'])(
  'opens a private document from the %s account menu',
  async (view) => {
    useAuth.mockReturnValue({
      user: { email: 'student@example.org', is_anonymous: false },
    });
    render(
      <MantineProvider>
        <PrivatePlanProvider enabled>
          <NavBarMantine />
        </PrivatePlanProvider>
      </MantineProvider>,
    );
    const desktop = view === 'desktop';
    const trigger = desktop
      ? screen.getByRole('button', { name: 'Account menu' })
      : screen.getByRole('button', { name: 'Open navigation menu' });
    if (desktop) {
      // The anchored menu hides when its trigger has no layout in jsdom.
      jest
        .spyOn(document.documentElement, 'clientWidth', 'get')
        .mockReturnValue(1280);
      jest
        .spyOn(document.documentElement, 'clientHeight', 'get')
        .mockReturnValue(800);
      jest.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: 120,
        bottom: 44,
        width: 120,
        height: 44,
      });
    }
    fireEvent.click(trigger);
    const container = await screen.findByRole(desktop ? 'menu' : 'dialog');
    const link = within(container).getByText('My Plans').closest('a');
    expect(link).toHaveAttribute('href', '/planner#saved');
    expect(link.relList.contains('noreferrer')).toBe(true);
    if (desktop) fireEvent.keyDown(container, { key: 'ArrowDown' });
    else link.focus();
    expect(link).toHaveFocus();
  },
);
