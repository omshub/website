import type { Preview } from '@storybook/nextjs-vite';
import { useLayoutEffect, useRef } from 'react';
import { useMantineColorScheme } from '@mantine/core';
import MantineThemeProvider from '@/components/providers/MantineProvider';
import { AuthProvider } from '@/context/AuthContext';
import { startSession } from './student';
import '../app/tailwind.css';

function Theme({ scheme }: { scheme: 'light' | 'dark' }) {
  const { setColorScheme } = useMantineColorScheme();
  const selected = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (selected.current !== scheme) {
      selected.current = scheme;
      setColorScheme(scheme);
    }
  }, [scheme, setColorScheme]);
  useLayoutEffect(() => {
    // Empty notification regions would stretch snapshots to the viewport bottom.
    const root = document.documentElement.classList;
    const classes = [
      '[--font-inter:Inter]',
      'scheme-light',
      'dark:scheme-dark',
      '[&_.mantine-Notifications-root:has(>div:only-child:empty)]:contents',
    ];
    root.add(...classes);
    return () => root.remove(...classes);
  }, []);
  return null;
}

const preview: Preview = {
  globalTypes: {
    theme: {
      toolbar: {
        title: 'Site theme',
        items: ['light', 'dark'],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  parameters: {
    throwPlayFunctionExceptions: true,
    nextjs: { appDirectory: true },
    controls: {
      matchers: { color: /(background|color)$/i, date: /Date$/ },
    },
  },
  beforeEach({ parameters }) {
    const endSession = startSession(parameters.student, parameters.pending);
    const saved = [
      [localStorage, 'mantine-color-scheme-value'],
      [localStorage, 'omshub:courses-table:settings'],
      [localStorage, 'omshub-bookmarks'],
      [sessionStorage, 'authWelcomeShown'],
      [sessionStorage, 'authReturnTo'],
    ] as const;
    const restore = saved.map(([storage, key]) => {
      const value = storage.getItem(key);
      storage.removeItem(key);
      return () =>
        value === null ? storage.removeItem(key) : storage.setItem(key, value);
    });
    return () => {
      endSession();
      restore.forEach((reset) => reset());
    };
  },
  decorators: [
    (Story, { globals }) => (
      <MantineThemeProvider>
        <Theme scheme={globals.theme} />
        <AuthProvider>
          <Story />
        </AuthProvider>
      </MantineThemeProvider>
    ),
  ],
};

export default preview;
