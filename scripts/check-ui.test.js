/** @jest-environment node */

const { spawnSync } = require('node:child_process');
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { dirname, join } = require('node:path');

function check(files) {
  const cwd = mkdtempSync(join(tmpdir(), 'omshub-ui-'));
  try {
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(dirname(join(cwd, file)), { recursive: true });
      writeFileSync(join(cwd, file), text);
    }
    return spawnSync(
      process.execPath,
      [require.resolve('../.eslint/check-ui.mjs'), ...Object.keys(files)],
      { cwd, encoding: 'utf8' },
    );
  } finally {
    rmSync(cwd, { recursive: true });
  }
}

test('allows theme configuration, class names and values from runtime data', () => {
  const result = check({
    'app/tailwind.css': `@layer theme, mantine, utilities;
      @import '@mantine/core/styles.css' layer(mantine);
      @source '../src'; @custom-variant dark (&:where(.dark *));
      @theme static { --color-ink: #111; }`,
    'app/Chart.tsx': `const example = '<style> in a string';
      export const Chart = ({ value, styles }) => <Box className="flex" style={styles}>
        <span style={value == null ? undefined : { width: value * 2 }} />
        <span style={{ left: \`\${value}%\` }} />
      </Box>;`,
  });
  expect(result.stderr).toBe('');
  expect(result.status).toBe(0);
});

test('accepts a new page inside the shared layout, including an aliased import', () => {
  const result = check({
    'app/new/page.tsx': `import Layout from '../_components/PageLayout';
      export default function Page() {
        return <Layout badge="OMS" title="News" description="Updates">News</Layout>;
      }`,
    'app/new/nested/page.jsx': `import Layout from '../../_components/PageLayout';
      export default () => <Layout badge="OMS" title="News" description="Updates">News</Layout>;`,
  });
  expect(result.stderr).toBe('');
  expect(result.status).toBe(0);
});

test('rejects custom page shells and branches that skip the shared layout', () => {
  const result = check({
    'app/new/page.jsx': 'export default () => <main><h1>Custom</h1></main>;',
    'app/new/nested/page.tsx': `import PageLayout from '../../_components/PageLayout';
      export default function Page() {
        if (loading) return <p>Loading</p>;
        return <PageLayout badge="OMS" title="News" description="Updates">News</PageLayout>;
      }`,
    'app/wrong/page.tsx': `import PageLayout from './PageLayout';
      export default function Page() { return <PageLayout>Custom</PageLayout>; }`,
    'app/shadow/page.jsx': `import Shell from '../_components/PageLayout';
      export default function Page() {
        const Shell = () => <div>Custom</div>;
        return <Shell badge="OMS" title="News" description="Updates">News</Shell>;
      }`,
    'app/implicit/page.jsx': `import Shell from '../_components/PageLayout';
      export default function Page() {
        if (process.env.NEWS_ENABLED)
          return <Shell badge="OMS" title="News" description="Updates">News</Shell>;
      }`,
  });
  expect(result.status).toBe(1);
  for (const route of [
    'new/page.jsx',
    'new/nested/page.tsx',
    'wrong/page.tsx',
    'shadow/page.jsx',
    'implicit/page.jsx',
  ])
    expect(result.stderr).toContain(`app/${route}:1:`);
  expect(result.stderr).toContain('app/_components/PageLayout');
});

test('rejects a bulk ESLint baseline even when the staged control is valid', () => {
  const result = check({
    'app/Save.tsx': 'export const Save = () => <Button>Save</Button>;',
    'eslint-suppressions.json': JSON.stringify({
      'app/Save.tsx': { 'omshub/prefer-mantine': { count: 1 } },
    }),
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('eslint-suppressions.json:1:');
});

test('reports each stylesheet and custom selectors even inside @theme', () => {
  const result = check({
    'app/Extra.module.css': '.box {}',
    'app/extra.scss': '',
    'app/tailwind.css': '@theme {\n .box { color: red; } }',
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('app/Extra.module.css:1:');
  expect(result.stderr).toContain('app/extra.scss:1:');
  expect(result.stderr).toContain('app/tailwind.css:2:');
});

test('rejects non-framework styles imported through the entry point', () => {
  const result = check({ 'app/tailwind.css': `@import './overrides.css';` });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('app/tailwind.css:1:');
});

test('flags style blocks, mixed objects, typed constants and Mantine overrides at their use sites', () => {
  const result = check({
    'app/View.tsx': `const panel = { margin: -1 } as const;
      const view = <>
        <style jsx>{'.box {}'}</style>
        <i style={{ top: point.y, color: 'red' }} />
        <Box style={active ? panel : undefined} />
        <Button styles={{ root: { padding: 8 } }} />
      </>;`,
    'Story example.jsx': 'const Story = <span style={{ width: `50%` }} />;',
  });
  expect(result.status).toBe(1);
  for (const line of [3, 4, 5, 6])
    expect(result.stderr).toContain(`app/View.tsx:${line}:`);
  expect(result.stderr).toContain('Story example.jsx:1:');
});
