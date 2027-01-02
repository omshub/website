import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path/posix';
import ts from 'typescript';

const workflows = new Set([
  'app/costs/CostEstimator.tsx',
  'app/course/[courseid]/_components/CourseRegistration.tsx',
  'app/course/[courseid]/_components/WorkloadTimeline.tsx',
  'app/documents/GuideSearch.tsx',
  'app/planner/Worksheet.tsx',
  'app/schedule/_components/ScheduleContent.tsx',
]);

// Server-only output, app infrastructure and the live catalog loader aren't preview surfaces.
const boundaries = new Set([
  'src/components/SocialCard.tsx',
  'src/components/StructuredData.tsx',
  'app/_components/AuthErrorNotification.tsx',
  'app/_components/BrowserCourseList.tsx',
]);

function requiresStory(file) {
  if (workflows.has(file)) return true;
  return (
    /^(src\/components|app\/_components)\/.*\.[jt]sx$/.test(file) &&
    !file.includes('.stories.') &&
    !file.startsWith('src/components/providers/') &&
    !file.startsWith('app/_components/analytics/') &&
    !boundaries.has(file)
  );
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' });
}

const staged = process.argv.includes('--staged');
const paths = git(
  'ls-files',
  '-z',
  '--cached',
  ...(staged ? [] : ['--others', '--exclude-standard']),
  '--',
  'src',
  'app',
).split('\0');
const files = new Set(
  paths.filter(
    (file) =>
      /\.[jt]sx?$/.test(file) &&
      !/\.(?:test|spec)\.|\/__(?:tests|mocks)__\//.test(file) &&
      (staged || existsSync(file)),
  ),
);
// A partially staged edit must not get credit for a story left in the working tree.
const unstaged = new Set(
  staged
    ? git('diff-files', '--name-only', '-z', '--', 'src', 'app').split('\0')
    : [],
);
function parse(file) {
  const text = unstaged.has(file)
    ? git('show', `:${file}`)
    : readFileSync(file, 'utf8');
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
}

function isStory(source) {
  return (
    source.statements.some(ts.isExportAssignment) &&
    source.statements.some(
      (node) =>
        ts.isVariableStatement(node) &&
        node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) &&
        node.declarationList.declarations.some(
          ({ initializer }) =>
            initializer && ts.isObjectLiteralExpression(initializer),
        ),
    )
  );
}

// Follow JSX and Mantine's component prop, not imports of types, fixtures or utilities.
function renderedImports(source) {
  const used = new Set();
  function visit(node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))
      used.add(node.tagName.text);
    if (ts.isPropertyAssignment(node) && node.name.text === 'component')
      used.add(node.initializer.text);
    if (ts.isJsxAttribute(node) && node.name.text === 'component')
      used.add(node.initializer?.expression?.text);
    ts.forEachChild(node, visit);
  }
  visit(source);
  const children = [];
  for (const node of source.statements) {
    if (!ts.isImportDeclaration(node)) continue;
    const clause = node.importClause;
    if (!clause || clause.isTypeOnly) continue;
    const named = clause.namedBindings;
    if (
      !(clause.name && used.has(clause.name.text)) &&
      !(
        named &&
        ts.isNamedImports(named) &&
        named.elements.some(
          (item) => !item.isTypeOnly && used.has(item.name.text),
        )
      )
    )
      continue;
    const path = node.moduleSpecifier.text;
    if (!path.startsWith('.') && !path.startsWith('@/')) continue;
    const base = path.startsWith('@/')
      ? `src/${path.slice(2)}`
      : join(dirname(source.fileName), path);
    const child = ['', '.tsx', '.jsx', '/index.tsx', '/index.jsx']
      .map((suffix) => base + suffix)
      .find((file) => files.has(file));
    if (child) children.push(child);
  }
  return children;
}

const covered = new Set();
for (const file of files) {
  if (!/^src\/.*\.stories\.[jt]sx?$/.test(file)) continue;
  const source = parse(file);
  if (isStory(source))
    for (const child of renderedImports(source)) covered.add(child);
}
for (const file of covered) {
  for (const child of renderedImports(parse(file))) covered.add(child);
}
for (const file of files) {
  if (requiresStory(file) && !covered.has(file)) {
    console.error(
      `${file}: Render this component in a src/**/*.stories.tsx story or a covered parent. See README.md#ui-rules-for-contributors-and-coding-agents`,
    );
    process.exitCode = 1;
  }
}
