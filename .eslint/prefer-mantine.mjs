const controls = new Map([
  ['button', 'Button or ActionIcon'],
  ['input', 'TextInput or the matching Mantine input'],
  ['select', 'NativeSelect or Select'],
  ['textarea', 'Textarea'],
  ['dialog', 'Modal or Drawer'],
  ['progress', 'Progress or Loader'],
  ['meter', 'Progress'],
]);

const inputTypes = new Map([
  ['checkbox', 'Checkbox'],
  ['radio', 'Radio'],
  ['number', 'NumberInput'],
  ['password', 'PasswordInput'],
  ['range', 'Slider'],
  ['file', 'FileInput'],
  ['color', 'ColorInput'],
  ['submit', 'Button'],
  ['reset', 'Button'],
  ['button', 'Button or ActionIcon'],
]);

const widgets = new Map([
  ['button', 'Button or ActionIcon'],
  ['checkbox', 'Checkbox'],
  ['combobox', 'Select, Autocomplete or Combobox'],
  ['listbox', 'Select or Combobox'],
  ['menu', 'Menu'],
  ['dialog', 'Modal or Drawer'],
  ['alertdialog', 'Modal'],
  ['tooltip', 'Tooltip'],
  ['progressbar', 'Progress or Loader'],
  ['radio', 'Radio'],
  ['slider', 'Slider'],
  ['spinbutton', 'NumberInput'],
  ['switch', 'Switch'],
  ['tablist', 'Tabs'],
  ['textbox', 'TextInput or Textarea'],
  ['searchbox', 'TextInput or Autocomplete'],
]);

function attribute(node, name) {
  return node.attributes.find(
    (a) => a.type === 'JSXAttribute' && a.name.name === name,
  );
}

function prop(node, name) {
  const attr = attribute(node, name);
  if (!attr) return undefined;
  if (!attr.value) return true;
  const value = attr.value.expression ?? attr.value;
  if (value.type === 'Literal') return value.value;
  if (value.type === 'TemplateLiteral' && value.expressions.length === 0)
    return value.quasis[0].value.cooked;
}

const containers = new Set([
  'div',
  'span',
  'section',
  'aside',
  'p',
  'Box',
  'Flex',
  'Group',
  'Stack',
  'Paper',
  'Text',
]);

function replacement(node, tag) {
  const element = containers.has(tag) ? (prop(node, 'component') ?? tag) : tag;
  if (element === 'input') {
    const type = prop(node, 'type');
    if (type === 'hidden') return;
    return inputTypes.get(type) ?? controls.get('input');
  }
  if (controls.has(element)) return controls.get(element);
  if (tag === 'UnstyledButton') return controls.get('button');
  if (prop(node, 'unstyled') === true || prop(node, 'variant') === 'unstyled') {
    return 'a themed Mantine variant';
  }
  const role = prop(node, 'role');
  if (widgets.has(role)) return widgets.get(role);
  if (role === 'radiogroup' && containers.has(element)) return 'Radio.Group';
  if (containers.has(element)) {
    if (role === 'alert' && attribute(node, 'className'))
      return 'Alert or notifications.show';
    if (attribute(node, 'onClick')) return controls.get('button');
  }
}

export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      prefer:
        'Use {{replacement}} from Mantine or reuse a shared control instead of <{{tag}}>. If neither works, explain why with /* mantine-exception: reason */ after the tag name.',
    },
  },
  create(context) {
    const imports = new Map();
    return {
      ImportDeclaration(node) {
        if (node.source.value !== '@mantine/core') return;
        for (const specifier of node.specifiers) {
          if (specifier.type === 'ImportSpecifier')
            imports.set(specifier.local.name, specifier.imported.name);
        }
      },
      JSXOpeningElement(node) {
        const name =
          node.name.type === 'JSXMemberExpression'
            ? node.name.property.name
            : node.name.name;
        const tag = imports.get(name) ?? name;
        const suggested = replacement(node, tag);
        if (!suggested) return;
        const comments = context.sourceCode.getCommentsAfter(node.name);
        if (
          comments.some(({ value }) =>
            /^\s*mantine-exception:\s*\S/.test(value),
          )
        )
          return;
        context.report({
          node: node.name,
          messageId: 'prefer',
          data: { tag, replacement: suggested },
        });
      },
    };
  },
};
