import { fireEvent, render, screen, within } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { useAuth } from '@/context/AuthContext';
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

it.each(['desktop', 'mobile'])(
  'opens a private document from the %s account menu',
  async (view) => {
    useAuth.mockReturnValue({
      user: { email: 'student@example.org', is_anonymous: false },
    });
    render(
      <MantineProvider>
        <NavBarMantine />
      </MantineProvider>,
    );
    const desktop = view === 'desktop';
    const trigger = desktop
      ? screen.getByRole('button', { name: 'Account menu' })
      : screen.getByRole('button', { name: 'Open navigation menu' });
    fireEvent.click(trigger);
    const container = await screen.findByRole(desktop ? 'menu' : 'dialog');
    const link = within(container).getByText('My Plans').closest('a');
    expect(link).toHaveAttribute('href', '/planner#saved');
    expect(link.relList.contains('noreferrer')).toBe(true);
    link.focus();
    expect(link).toHaveFocus();
  },
);
