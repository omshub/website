/** @jest-environment node */

const { spawnSync } = require('node:child_process');
const { dirname, join } = require('node:path');

const eslint = join(
  dirname(require.resolve('eslint/package.json')),
  require('eslint/package.json').bin.eslint,
);

function lint(filename, code) {
  const result = spawnSync(
    process.execPath,
    [eslint, '--stdin', '--stdin-filename', filename, '--format', 'json'],
    { input: code, encoding: 'utf8' },
  );
  if (result.status !== 0 && result.status !== 1) throw Error(result.stderr);
  const [report] = JSON.parse(result.stdout);
  return report.messages.map(({ ruleId, message }) => `${ruleId}: ${message}`);
}

test('suggests Mantine controls and catches aliased imports and custom widgets', () => {
  const messages = lint(
    'app/Controls.tsx',
    `
    import { UnstyledButton as Bare } from '@mantine/core';
    export const Controls = () => <>
      <button>Save</button><input type={'number'} /><textarea /><select />
      <Bare /><Box component='button' /><Button unstyled />
      <div role={'dialog'} /><span onClick={save} /><div role='listbox' />
      <div className='banner' role='alert' /><progress /><div role='tooltip' />
    </>`,
  );
  const suggestions = [
    'Button',
    'NumberInput',
    'Textarea',
    'NativeSelect',
    'Button',
    'Button',
    'a themed Mantine variant',
    'Modal',
    'Button',
    'Select',
    'Alert',
    'Progress',
    'Tooltip',
  ];
  expect(messages).toEqual(
    suggestions.map((name) =>
      expect.stringContaining(`omshub/prefer-mantine: Use ${name}`),
    ),
  );
});

test('allows shared controls, semantics and nonvisual form fields', () => {
  expect(
    lint(
      'src/Controls.jsx',
      `
    export const Form = () => <form>
      <input type='hidden' name='id' /><p role='alert'>Invalid code</p>
      <Button unstyled={false} /><SharedSelect /><TextInput /><NativeSelect />
      <Modal /><div className='flex'><span>Info</span></div>
    </form>`,
    ),
  ).toEqual([]);
});

test('a reason exempts only that control, even in stories', () => {
  const messages = lint(
    'src/stories/Controls.stories.tsx',
    `
    export const Example = () => <>
      <button /* mantine-exception: the host measures this DOM handle */ />
      <input /* mantine-exception: */ /><select />
    </>`,
  );
  expect(messages).toEqual([
    expect.stringContaining('Use TextInput'),
    expect.stringContaining('Use NativeSelect'),
  ]);
});
