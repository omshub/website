import type { Meta, StoryObj } from '@storybook/react';
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test';
import { useFocusReturn } from '@mantine/hooks';
import { NavBarMantine } from '@/components/NavBarMantine';
import LoginDrawer from '@/components/LoginDrawer';
import { MenuContextProvider, useMenu } from '@/context/MenuContext';
import { useAuth } from '@/context/AuthContext';
import { withSearch } from '../../../.storybook/search';
import { student } from '../../../.storybook/student';

function SignIn() {
  const { loginOpen, handleLoginClose } = useMenu();
  const auth = useAuth();
  useFocusReturn({ opened: loginOpen });
  return (
    <LoginDrawer
      key={auth?.loginEpoch}
      opened={loginOpen}
      onClose={handleLoginClose}
    />
  );
}

const meta = {
  title: 'Navigation/NavBar',
  component: NavBarMantine,
  parameters: { layout: 'fullscreen' },
  decorators: [
    withSearch,
    (Story) => (
      <MenuContextProvider>
        <Story />
        <SignIn />
      </MenuContextProvider>
    ),
  ],
} satisfies Meta<typeof NavBarMantine>;

export default meta;
type Story = StoryObj<typeof meta>;

export const LoggedOut: Story = {};
export const LoggedIn: Story = { parameters: { student } };
export const WithCustomPhoto: Story = {
  parameters: {
    student: {
      ...student,
      user_metadata: { ...student.user_metadata, avatar_url: '/logo.png' },
    },
  },
};
export const DarkMode: Story = {
  parameters: { student },
  globals: { theme: 'dark' },
};

async function openNavigation(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const page = within(canvasElement.ownerDocument.body);
  const desktop = canvas.queryByRole('button', { name: 'Change theme' });
  if (!desktop) {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Open navigation menu' }),
    );
  }
  return { page, desktop };
}

export const ThemeToggleInteraction: Story = {
  play: async ({ canvasElement }) => {
    const { page, desktop } = await openNavigation(canvasElement);
    const root = canvasElement.ownerDocument.documentElement;
    const dark = root.dataset.mantineColorScheme === 'dark';
    const target = dark ? 'Light' : 'Dark';
    if (desktop) {
      await userEvent.click(desktop);
      await userEvent.click(
        await page.findByRole('menuitem', { name: target }),
      );
    } else {
      await userEvent.click(
        await page.findByRole('button', { name: `${target} theme` }),
      );
    }
    await expect(root).toHaveAttribute(
      'data-mantine-color-scheme',
      target.toLowerCase(),
    );
  },
};

async function openDialog(
  canvasElement: HTMLElement,
  action: 'Sign In' | 'Search courses',
) {
  const menu = within(canvasElement).queryByRole('button', {
    name: 'Open navigation menu',
  });
  const { page, desktop } = await openNavigation(canvasElement);
  const button = await page.findByRole('button', {
    name: action === 'Sign In' ? action : /^Search courses/,
  });
  await userEvent.click(button);
  const dialog = await page.findByRole('dialog', {
    name: action === 'Sign In' ? 'Sign in to OMSHub' : 'Course search',
  });
  const input = within(dialog).getByRole('textbox', {
    name: action === 'Sign In' ? 'Email address' : 'Search courses',
  });
  await waitFor(
    () => {
      expect(page.queryAllByRole('dialog')).toHaveLength(1);
      expect(input).toHaveFocus();
    },
    { timeout: 6000 },
  );

  async function dismiss(closeButton?: HTMLElement) {
    if (closeButton) await userEvent.click(closeButton);
    else await fireEvent.keyDown(input, { key: 'Escape' });
    const trigger = desktop ? button : menu;
    await waitFor(
      () => {
        expect(page.queryByRole('dialog')).not.toBeInTheDocument();
        expect(trigger).toBeVisible();
        expect(trigger).toHaveFocus();
      },
      { timeout: 6000 },
    );
  }
  return { dialog: within(dialog), input, dismiss };
}

export const SignInInteraction: Story = {
  play: async ({ canvasElement }) => {
    const first = await openDialog(canvasElement, 'Sign In');
    await first.dismiss();
    const next = await openDialog(canvasElement, 'Sign In');
    await next.dismiss(
      next.dialog.getByRole('button', { name: 'Close sign in' }),
    );
    const { input } = await openDialog(canvasElement, 'Sign In');
    await expect(input).toBeEnabled();
  },
};

export const SearchInteraction: Story = {
  play: async ({ canvasElement }) => {
    const first = await openDialog(canvasElement, 'Search courses');
    await first.dismiss();
    const { dialog: search, input } = await openDialog(
      canvasElement,
      'Search courses',
    );
    await fireEvent.change(input, {
      target: { value: 'KBAI' },
    });
    await waitFor(
      () => {
        expect(
          search.getByText(/Knowledge-Based Artificial Intelligence/),
        ).toBeVisible();
        expect(search.queryByText('Machine Learning')).not.toBeInTheDocument();
      },
      { timeout: 6000 },
    );
  },
};

export const MobileView: Story = {
  parameters: { student },
  globals: { viewport: { value: 'mobile1' } },
};
