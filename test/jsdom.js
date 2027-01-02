const BaseEnvironment = require('@jest/environment-jsdom-abstract').default;
const jsdom = require('jsdom');

// Tailwind's ESM dependencies need Node's loader, outside the Jest VM.
async function compileUtilities() {
  const tailwind = require('@tailwindcss/postcss');
  const postcss = require('postcss');
  const from = require('node:path').resolve('app/tailwind.css');
  const source = require('node:fs').readFileSync(from, 'utf8');
  const result = await postcss([
    tailwind({ optimize: { minify: false } }),
  ]).process(source, { from });
  return result.css;
}

let utilities;

module.exports = class JSDOMEnvironment extends BaseEnvironment {
  constructor(config, context) {
    super(config, context, jsdom);
    this.global.compileUtilities = () => (utilities ??= compileUtilities());
  }
};
