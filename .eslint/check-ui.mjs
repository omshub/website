import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import postcss from 'postcss';
import ts from 'typescript';

function reject(file, line, reason) {
  console.error(`${file}:${line}: ${reason}`);
  process.exitCode = 1;
}

function checkStylesheet(file) {
  if (file !== 'app/tailwind.css') {
    reject(
      file,
      1,
      'Use Mantine components and Tailwind utilities instead of a stylesheet.',
    );
    return;
  }

  const root = postcss.parse(readFileSync(file, 'utf8'), { from: file });
  root.walk((node) => {
    if (node.type === 'comment') return;
    if (node.type === 'atrule' && node.parent === root) {
      if (node.name === 'theme') return;
      if (
        !node.nodes &&
        ['source', 'custom-variant', 'layer'].includes(node.name)
      )
        return;
      if (
        !node.nodes &&
        node.name === 'import' &&
        /^['"](?:@mantine\/|tailwindcss[/'"])/.test(node.params)
      )
        return;
    }
    if (
      node.type === 'decl' &&
      node.parent.name === 'theme' &&
      node.prop.startsWith('--')
    )
      return;
    reject(
      file,
      node.source.start.line,
      'Keep only framework imports, Tailwind directives and theme tokens in app/tailwind.css.',
    );
    return false;
  });
}

// The landing page and course detail have their own heroes. Compare redirects.
// Schedule renders PageIntro with live registration stats in ScheduleContent.
const customPages = new Set([
  'app/page.tsx',
  'app/course/[courseid]/page.tsx',
  'app/compare/page.tsx',
  'app/schedule/page.tsx',
]);

function checkPageLayout(source, checker) {
  const file = source.fileName;
  if (!/^app\/(?:.*\/)?page\.[jt]sx?$/.test(file) || customPages.has(file))
    return;

  const imported = source.statements.find(
    (statement) =>
      ts.isImportDeclaration(statement) &&
      resolve(dirname(file), statement.moduleSpecifier.text) ===
        resolve('app/_components/PageLayout'),
  )?.importClause?.name;
  const layout = imported && checker.getSymbolAtLocation(imported);
  const exported = source.statements.find(
    (statement) =>
      ts.isExportAssignment(statement) ||
      (ts.isFunctionDeclaration(statement) &&
        statement.modifiers?.some(
          (m) => m.kind === ts.SyntaxKind.DefaultKeyword,
        )),
  );
  const page =
    exported && ts.isExportAssignment(exported)
      ? ts.skipOuterExpressions(exported.expression)
      : exported;

  const roots = [];
  function collect(node) {
    if (ts.isFunctionLike(node)) return;
    if (ts.isReturnStatement(node)) roots.push(node.expression);
    else ts.forEachChild(node, collect);
  }
  if (page?.body) {
    if (ts.isBlock(page.body)) {
      const last = page.body.statements.at(-1);
      if (last && ts.isReturnStatement(last)) collect(page.body);
    } else roots.push(page.body);
  }

  function usesLayout(expression) {
    if (!expression) return false;
    const root = ts.skipOuterExpressions(expression);
    return (
      ts.isJsxElement(root) &&
      checker.getSymbolAtLocation(root.openingElement.tagName) === layout
    );
  }
  if (!layout || !roots.length || !roots.every(usesLayout))
    reject(
      file,
      1,
      'End the default page function with a return of <PageLayout> from app/_components/PageLayout. Use it for every return, with badge, title, description and page content.',
    );
}

function checkComponents(files) {
  const program = ts.createProgram(files, {
    allowJs: true,
    jsx: ts.JsxEmit.Preserve,
    noLib: true,
    noResolve: true,
    types: [],
  });
  const checker = program.getTypeChecker();
  const resolving = new Set();

  function hasStaticStyle(expression) {
    const node = ts.skipOuterExpressions(expression);
    if (ts.isIdentifier(node)) {
      const symbol = ts.isShorthandPropertyAssignment(node.parent)
        ? checker.getShorthandAssignmentValueSymbol(node.parent)
        : checker.getSymbolAtLocation(node);
      const decl = symbol?.valueDeclaration;
      if (
        !decl ||
        !ts.isVariableDeclaration(decl) ||
        !decl.initializer ||
        !(decl.parent.flags & ts.NodeFlags.Const) ||
        resolving.has(decl)
      )
        return false;
      resolving.add(decl);
      const result = hasStaticStyle(decl.initializer);
      resolving.delete(decl);
      return result;
    }
    if (ts.isObjectLiteralExpression(node)) {
      return node.properties.some((prop) => {
        if (ts.isPropertyAssignment(prop))
          return hasStaticStyle(prop.initializer);
        if (ts.isSpreadAssignment(prop)) return hasStaticStyle(prop.expression);
        if (ts.isShorthandPropertyAssignment(prop))
          return hasStaticStyle(prop.name);
        return false;
      });
    }
    if (ts.isConditionalExpression(node)) {
      return hasStaticStyle(node.whenTrue) || hasStaticStyle(node.whenFalse);
    }
    if (ts.isBinaryExpression(node)) {
      if (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken)
        return hasStaticStyle(node.right);
      if (
        node.operatorToken.kind === ts.SyntaxKind.BarBarToken ||
        node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken
      ) {
        return hasStaticStyle(node.left) || hasStaticStyle(node.right);
      }
      return hasStaticStyle(node.left) && hasStaticStyle(node.right);
    }
    if (ts.isTemplateExpression(node))
      return node.templateSpans.every((span) =>
        hasStaticStyle(span.expression),
      );
    if (ts.isPrefixUnaryExpression(node)) return hasStaticStyle(node.operand);
    if (ts.isArrowFunction(node)) return hasStaticStyle(node.body);
    if (ts.isArrayLiteralExpression(node))
      return node.elements.some(hasStaticStyle);
    return ts.isLiteralExpression(node);
  }

  function visit(node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const source = node.getSourceFile();
      const report = (element, reason) =>
        reject(
          source.fileName,
          source.getLineAndCharacterOfPosition(element.getStart()).line + 1,
          reason,
        );
      if (node.tagName.getText() === 'style')
        report(node, 'Replace <style> with Tailwind utilities.');
      for (const prop of node.attributes.properties) {
        if (
          !ts.isJsxAttribute(prop) ||
          !['style', 'styles', 'sx', 'css'].includes(prop.name.getText())
        )
          continue;
        const value = prop.initializer;
        const expression =
          value && ts.isJsxExpression(value) ? value.expression : value;
        if (expression && hasStaticStyle(expression)) {
          report(
            prop,
            'Move static styles to Tailwind className or Mantine theme defaults. Keep only runtime values inline.',
          );
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  for (const source of program.getSourceFiles()) {
    checkPageLayout(source, checker);
    visit(source);
  }
}

const args = process.argv.slice(2);
const files = args.length
  ? args.map((file) => relative(process.cwd(), file).split(sep).join('/'))
  : execFileSync('git', ['ls-files', '-coz', '--exclude-standard'], {
      encoding: 'utf8',
    })
      .split('\0')
      .filter((file) => file && existsSync(file));

if (existsSync('eslint-suppressions.json')) {
  reject(
    'eslint-suppressions.json',
    1,
    'Fix lint violations instead of adding a suppression baseline.',
  );
}

const components = [];
for (const file of files) {
  if (/\.(?:css|s[ac]ss|less|styl|pcss|postcss)$/i.test(file))
    checkStylesheet(file);
  if (/\.(?:tsx|jsx|[cm]?js)$|\/page\.ts$/i.test(file)) components.push(file);
}
if (components.length) checkComponents(components);
if (process.exitCode)
  console.error('See README.md#ui-rules-for-contributors-and-coding-agents');
