import react from 'eslint-plugin-react-x';
import tseslint from 'typescript-eslint';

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
