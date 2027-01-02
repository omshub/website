import react from 'eslint-plugin-react-x';
import tseslint from 'typescript-eslint';
import preferMantine from './prefer-mantine.mjs';

export const mantineConfig = {
  files: ['**/*.{js,jsx,tsx,mjs,cjs}'],
  ignores: ['**/*.{test,spec}.*', '**/__{tests,mocks}__/**', 'test/**'],
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
  linterOptions: { noInlineConfig: true },
  plugins: { omshub: { rules: { 'prefer-mantine': preferMantine } } },
  rules: { 'omshub/prefer-mantine': 'error' },
};

// These plugins need the TypeScript 6 compiler API, not the app's native tsc.
export default [
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{jsx,tsx}'],
    plugins: { 'react-x': react },
    rules: {
      'react-x/no-duplicate-key': 'error',
      'react-x/no-missing-key': 'error',
    },
  },
];
