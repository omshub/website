import nextPlugin from '@next/eslint-plugin-next';
import lintConfig from '@omshub/eslint-config';
import { defineConfig } from 'eslint/config';
import hooksPlugin from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default defineConfig(
  {
    ignores: [
      '.next/**',
      'coverage/**',
      '.worktrees/**',
      'node_modules/**',
      'out/**',
      'storybook-static/**',
      'public/**',
      '**/*.stories.tsx',
      '**/*.stories.ts',
      '**/*.stories.js',
      '.storybook/**',
    ],
  },
  lintConfig,
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    plugins: {
      '@next/next': nextPlugin,
      'react-hooks': hooksPlugin,
    },
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.jest,
      },
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      // Disable Pages Router rule - this is an App Router project
      '@next/next/no-page-custom-font': 'off',
    },
  },
);
