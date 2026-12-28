import { resolve } from 'node:path';
import type { StorybookConfig } from '@storybook/nextjs-vite';
import { mergeConfig } from 'vite';
const config: StorybookConfig = {
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(js|jsx|ts|tsx)'],

  addons: [
    '@storybook/addon-links',
    '@storybook/addon-a11y',
    '@chromatic-com/storybook',
    '@storybook/addon-docs',
  ],

  framework: {
    name: '@storybook/nextjs-vite',
    options: {},
  },

  viteFinal: (config) =>
    mergeConfig(config, {
      resolve: {
        // The app tsconfig excludes stories, so its path plugin skips their imports.
        alias: {
          '@/lib/supabase/client': resolve('.storybook/student.ts'),
          '@': resolve('src'),
        },
        preserveSymlinks: false,
      },
      optimizeDeps: { include: ['@mantine/core', '@mantine/hooks'] },
    }),
};
export default config;
