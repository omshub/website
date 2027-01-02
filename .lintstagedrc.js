module.exports = {
  '*.{ts,tsx,js,jsx,mjs,cjs}': 'eslint --fix --no-warn-ignored',
  '*': ['node .eslint/check-ui.mjs', 'prettier --write --ignore-unknown'],
};
