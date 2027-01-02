/** @jest-environment node */

const { execFileSync, spawnSync } = require('node:child_process');
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { dirname, join } = require('node:path');

const script = require.resolve('../.eslint/check-stories.mjs');
const component = 'src/components/Panel.tsx';
const story = 'src/stories/Panel.stories.tsx';
const example = `import Panel from '@/components/Panel';
  export default { component: Panel };
  export const Default = {};`;
// Keep the temporary repository independent of the caller's Git index and worktree.
const env = { PATH: process.env.PATH };
let cwd;

function write(file, source) {
  mkdirSync(dirname(join(cwd, file)), { recursive: true });
  writeFileSync(join(cwd, file), source);
}

function git(...args) {
  execFileSync('git', args, { cwd, env });
}

function check(...args) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd,
    env,
    encoding: 'utf8',
  });
}

beforeEach(() => {
  cwd = mkdtempSync(join(tmpdir(), 'omshub-stories-'));
  git('init', '--quiet');
  write(component, 'export default function Panel() { return <Box />; }');
});
afterEach(() => rmSync(cwd, { recursive: true, force: true }));

test('covers nested UI rendered through an aliased import but not unused or type-only imports', () => {
  write(
    component,
    `import { Item as Row } from './Item';
    import Unused from './Unused';
    import type Info from './Info';
    export default function Panel() { return <Row />; }`,
  );
  for (const name of ['Item', 'Unused', 'Info'])
    write(
      `src/components/${name}.tsx`,
      `export function ${name}() { return <Box />; }`,
    );
  write(story, example);
  const result = check();
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('Unused.tsx');
  expect(result.stderr).toContain('Info.tsx');
  expect(result.stderr).not.toContain('Item.tsx');
  expect(result.stderr).not.toContain(component);
});

test('an undiscoverable file and a meta-only story do not cover the component', () => {
  write('app/Panel.stories.tsx', example);
  write(story, example.split('export const')[0]);
  expect(check().stderr).toContain(component);
});

test('enforces the index, not an unstaged fix or a locally restored story', () => {
  write(story, 'export default {}; export const Default = {};');
  git('update-index', '--add', component, story);
  write(story, example);
  expect(check('--staged').stderr).toContain(component);
  expect(check().status).toBe(0);
  git('update-index', story);
  rmSync(join(cwd, story));
  expect(check('--staged').status).toBe(0);
  git('update-index', '--remove', story);
  write(story, example);
  expect(check('--staged').stderr).toContain(component);
});
