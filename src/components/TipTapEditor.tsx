'use client';

import { useEffect, useCallback, useState } from 'react';
import {
  useEditor,
  useEditorState,
  EditorContent,
  type Editor,
} from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import Superscript from '@tiptap/extension-superscript';
import Subscript from '@tiptap/extension-subscript';
import Underline from '@tiptap/extension-underline';
import { Color } from '@tiptap/extension-color';
import { TextStyle } from '@tiptap/extension-text-style';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import { common, createLowlight } from 'lowlight';
import {
  Box,
  Group,
  ActionIcon,
  Tooltip,
  Divider,
  Paper,
  TextInput,
  Button,
  Popover,
  Stack,
  Text,
  ColorSwatch,
  SimpleGrid,
} from '@mantine/core';
import {
  IconBold,
  IconItalic,
  IconUnderline,
  IconStrikethrough,
  IconCode,
  IconHighlight,
  IconClearFormatting,
  IconH1,
  IconH2,
  IconH3,
  IconH4,
  IconList,
  IconListNumbers,
  IconListCheck,
  IconQuote,
  IconLink,
  IconLinkOff,
  IconArrowBackUp,
  IconArrowForwardUp,
  IconSeparator,
  IconSourceCode,
  IconSuperscript,
  IconSubscript,
  IconAlignLeft,
  IconAlignCenter,
  IconAlignRight,
  IconAlignJustified,
  IconColorPicker,
  IconCircleOff,
} from '@tabler/icons-react';
import { GT_COLORS } from '@/lib/theme';

const lowlight = createLowlight(common);

// Color palette for text colors
const TEXT_COLORS = [
  // Row 1: Grayscale
  { color: '#000000', label: 'Black' },
  { color: '#495057', label: 'Dark Gray' },
  { color: '#868e96', label: 'Gray' },
  { color: '#adb5bd', label: 'Light Gray' },
  // Row 2: GT Colors
  { color: GT_COLORS.navy, label: 'GT Navy' },
  { color: GT_COLORS.techGold, label: 'GT Gold' },
  { color: GT_COLORS.boldBlue, label: 'GT Blue' },
  { color: '#54585A', label: 'GT Gray' },
  // Row 3: Semantic colors
  { color: '#c92a2a', label: 'Red' },
  { color: '#e67700', label: 'Orange' },
  { color: '#2b8a3e', label: 'Green' },
  { color: '#1971c2', label: 'Blue' },
  // Row 4: More colors
  { color: '#862e9c', label: 'Purple' },
  { color: '#d6336c', label: 'Pink' },
  { color: '#0c8599', label: 'Cyan' },
  { color: '#5c940d', label: 'Lime' },
];

interface ToolbarButtonProps {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  popover?: boolean;
  onClick: () => void;
  disabled?: boolean;
}

function ToolbarButton({
  icon,
  label,
  active,
  popover,
  onClick,
  disabled,
}: ToolbarButtonProps) {
  const button = (
    <ActionIcon
      className='bg-transparent text-(--mantine-color-gray-7) disabled:opacity-45 dark:text-(--mantine-color-gray-4)
        enabled:not-aria-pressed:hover:bg-(--mantine-color-gray-2) dark:enabled:not-aria-pressed:hover:bg-(--mantine-color-dark-4)
        aria-pressed:bg-(--mantine-color-techGold-1) aria-pressed:text-(--mantine-color-navy-5) aria-pressed:shadow-[inset_0_-2px_currentColor]
        dark:aria-pressed:bg-(--mantine-color-navy-5) dark:aria-pressed:text-[#ffd676]
        focus-visible:outline-3 focus-visible:outline-solid focus-visible:-outline-offset-3 focus-visible:outline-[#006da8] dark:focus-visible:outline-[#ffd676]'
      aria-label={label}
      aria-pressed={active}
      variant='subtle'
      size='md'
      onClick={onClick}
      disabled={disabled}
    >
      {icon}
    </ActionIcon>
  );
  return (
    <Tooltip label={label} position='top' withArrow>
      {popover ? <Popover.Target>{button}</Popover.Target> : button}
    </Tooltip>
  );
}

interface TipTapEditorProps {
  initialValue?: string;
  onChange: (content: string) => void;
  placeholder?: string;
}

export default function TipTapEditor({
  initialValue = '',
  onChange,
  placeholder = 'Share your experience with this course...',
}: TipTapEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3, 4],
        },
        codeBlock: false,
        link: false,
        underline: false,
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          rel: 'noopener noreferrer',
          target: '_blank',
        },
      }),
      Placeholder.configure({
        placeholder,
      }),
      CodeBlockLowlight.configure({
        lowlight,
      }),
      Highlight,
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      Superscript,
      Subscript,
      Underline,
      TextStyle,
      Color,
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
    ],
    content: initialValue,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-label': 'Your review',
        'aria-multiline': 'true',
        class:
          'min-h-50 wrap-anywhere bg-white p-4 text-(--mantine-color-dark-7) dark:bg-(--mantine-color-dark-6) dark:text-(--mantine-color-dark-0) focus:outline-3 focus:outline-solid focus:-outline-offset-3 focus:outline-[#006da8] dark:focus:outline-[#ffd676]',
      },
    },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      onChange(html);
    },
    immediatelyRender: false,
  });

  useEffect(() => {
    if (editor && initialValue && editor.isEmpty) {
      editor.commands.setContent(initialValue);
    }
  }, [editor, initialValue]);

  if (!editor) return null;

  return (
    <Paper
      radius='md'
      withBorder
      className='overflow-hidden border-(--mantine-color-default-border)'
    >
      <EditorToolbar editor={editor} />
      {/* Keep presentation off the nodes serialized into a review. */}
      <EditorContent
        editor={editor}
        className='[&_p]:m-0 [&_p]:mb-[0.75em] [&_p:last-child]:mb-0
          [&_p.is-editor-empty:first-child]:before:pointer-events-none [&_p.is-editor-empty:first-child]:before:float-left
          [&_p.is-editor-empty:first-child]:before:h-0 [&_p.is-editor-empty:first-child]:before:text-(--mantine-color-dimmed)
          [&_p.is-editor-empty:first-child]:before:content-[attr(data-placeholder)] [&_.is-editor-empty:first-child]:before:[text-align:inherit]

          [&_:is(h1,h2,h3,h4)]:mx-0 [&_:is(h1,h2,h3,h4)]:mt-[1em] [&_:is(h1,h2,h3,h4)]:mb-[0.5em]
          [&_:is(h1,h2,h3,h4)]:text-(--mantine-color-navy-5) [&_:is(h2,h3,h4)]:font-semibold
          [&_h1]:text-[2em] [&_h1]:font-bold dark:[&_h1]:text-(--mantine-color-gray-0)
          [&_h2]:text-[1.5em] dark:[&_h2]:text-(--mantine-color-gray-1)
          [&_h3]:text-[1.25em] dark:[&_h3]:text-(--mantine-color-gray-2)
          [&_h4]:text-[1.1em] dark:[&_h4]:text-(--mantine-color-gray-3)
          [&_a]:text-[#005f91] dark:[&_a]:text-[#8fd5ff] [&_:is(a,u)]:underline
          [&_blockquote]:mx-0 [&_blockquote]:my-[1em] [&_blockquote]:border-0 [&_blockquote]:border-l-4 [&_blockquote]:border-solid
          [&_blockquote]:border-(--mantine-color-techGold-5) [&_blockquote]:pl-4 [&_blockquote]:italic
          [&_blockquote]:text-(--mantine-color-gray-7) dark:[&_blockquote]:text-(--mantine-color-gray-4)
          [&_hr]:mx-0 [&_hr]:my-[1.5em] [&_hr]:border-0 [&_hr]:border-t-2 [&_hr]:border-solid
          [&_hr]:border-(--mantine-color-gray-3) dark:[&_hr]:border-(--mantine-color-dark-4)
          [&_mark]:rounded-xs [&_mark]:bg-[#fff3b0] [&_mark]:px-[0.25em] [&_mark]:py-[0.125em] [&_mark]:text-inherit dark:[&_mark]:bg-[#5c4d1a]
          [&_:is(sub,sup)]:text-[0.75em] [&_sub]:align-sub [&_sup]:align-super

          [&_:is(ul,ol)]:mx-0 [&_:is(ul,ol)]:my-[0.5em] [&_:is(ul,ol)]:pl-6 [&_li]:mx-0 [&_li]:my-[0.25em]
          [&_ul[data-type=taskList]]:list-none [&_ul[data-type=taskList]]:pl-0 [&_ul[data-type=taskList]_ul[data-type=taskList]]:ml-6
          [&_ul[data-type=taskList]_li]:my-[0.5em] [&_ul[data-type=taskList]_li]:flex [&_ul[data-type=taskList]_li]:items-start [&_ul[data-type=taskList]_li]:gap-2
          [&_ul[data-type=taskList]_li>label]:shrink-0 [&_ul[data-type=taskList]_li>label]:select-none
          [&_ul[data-type=taskList]_input[type=checkbox]]:m-0 [&_ul[data-type=taskList]_input[type=checkbox]]:size-4.5
          [&_ul[data-type=taskList]_input[type=checkbox]]:cursor-pointer [&_ul[data-type=taskList]_input[type=checkbox]]:accent-(--mantine-color-techGold-5)
          [&_ul[data-type=taskList]_li>div]:flex-1 [&_li[data-checked=true]>div]:line-through [&_li[data-checked=true]>div]:opacity-60

          [&_code]:rounded-sm [&_code]:bg-(--mantine-color-gray-1) [&_code]:px-1.5 [&_code]:py-0.5 dark:[&_code]:bg-(--mantine-color-dark-5)
          [&_code]:font-[family-name:Monaco,Menlo,monospace] [&_code]:text-[0.9em]
          [&_pre]:mx-0 [&_pre]:my-[1em] [&_pre]:overflow-auto [&_pre]:rounded-lg [&_pre]:bg-(--mantine-color-gray-0) [&_pre]:p-4 dark:[&_pre]:bg-(--mantine-color-dark-6)
          [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-[0.875em] dark:[&_pre_code]:bg-transparent
          [&_pre_:is(.hljs-comment,.hljs-quote)]:text-[color:light-dark(#008000,#6a9955)]
          [&_pre_:is(.hljs-keyword,.hljs-selector-tag,.hljs-addition)]:text-[color:light-dark(#0000ff,#569cd6)]
          [&_pre_.hljs-string]:text-[color:light-dark(#a31515,#ce9178)]
          [&_pre_:is(.hljs-number,.hljs-literal,.hljs-variable,.hljs-template-variable,.hljs-tag_.hljs-attr)]:text-[color:light-dark(#098658,#b5cea8)]
          [&_pre_:is(.hljs-title,.hljs-section,.hljs-selector-id)]:text-[color:light-dark(#795e26,#dcdcaa)]'
      />
    </Paper>
  );
}

const popoverFocus = `[&_:focus-visible]:outline-3 [&_:focus-visible]:outline-solid [&_:focus-visible]:-outline-offset-3
  [&_:focus-visible]:outline-[#006da8] dark:[&_:focus-visible]:outline-[#ffd676] [&_button:focus-visible]:outline-offset-1`;

function EditorToolbar({ editor }: { editor: Editor }) {
  const [linkPopoverOpened, setLinkPopoverOpened] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [colorPopoverOpened, setColorPopoverOpened] = useState(false);

  const setLink = useCallback(() => {
    if (linkUrl === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else {
      editor
        .chain()
        .focus()
        .extendMarkRange('link')
        .setLink({ href: linkUrl })
        .run();
    }
    setLinkPopoverOpened(false);
    setLinkUrl('');
  }, [editor, linkUrl]);

  const openLinkPopover = useCallback(() => {
    const previousUrl = editor.getAttributes('link').href || '';
    setLinkUrl(previousUrl);
    setLinkPopoverOpened(true);
  }, [editor]);

  const setColor = useCallback(
    (color: string | null) => {
      if (color === null) editor.commands.unsetColor();
      else editor.commands.setColor(color);
      // A queued focus command can steal focus from the next popover.
      editor.view.focus();
      setColorPopoverOpened(false);
    },
    [editor],
  );

  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      underline: editor.isActive('underline'),
      strike: editor.isActive('strike'),
      code: editor.isActive('code'),
      highlight: editor.isActive('highlight'),
      color: editor.getAttributes('textStyle').color,
      heading: editor.getAttributes('heading').level,
      bulletList: editor.isActive('bulletList'),
      orderedList: editor.isActive('orderedList'),
      taskList: editor.isActive('taskList'),
      blockquote: editor.isActive('blockquote'),
      codeBlock: editor.isActive('codeBlock'),
      subscript: editor.isActive('subscript'),
      superscript: editor.isActive('superscript'),
      link: editor.isActive('link'),
      left: editor.isActive({ textAlign: 'left' }),
      center: editor.isActive({ textAlign: 'center' }),
      justify: editor.isActive({ textAlign: 'justify' }),
      right: editor.isActive({ textAlign: 'right' }),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  });

  return (
    <Box
      p='xs'
      className='border-0 border-b border-solid border-(--mantine-color-default-border) bg-(--mantine-color-gray-0) dark:bg-(--mantine-color-dark-6)'
    >
      <Group gap={4} wrap='wrap'>
        {/* Text formatting */}
        <Group gap={2}>
          <ToolbarButton
            icon={<IconBold size={16} />}
            label='Bold (Ctrl+B)'
            active={active.bold}
            onClick={() => editor.chain().focus().toggleBold().run()}
          />
          <ToolbarButton
            icon={<IconItalic size={16} />}
            label='Italic (Ctrl+I)'
            active={active.italic}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          />
          <ToolbarButton
            icon={<IconUnderline size={16} />}
            label='Underline (Ctrl+U)'
            active={active.underline}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          />
          <ToolbarButton
            icon={<IconStrikethrough size={16} />}
            label='Strikethrough'
            active={active.strike}
            onClick={() => editor.chain().focus().toggleStrike().run()}
          />
          <ToolbarButton
            icon={<IconCode size={16} />}
            label='Inline Code'
            active={active.code}
            onClick={() => editor.chain().focus().toggleCode().run()}
          />
        </Group>

        <Divider orientation='vertical' />

        {/* Highlight & Color */}
        <Group gap={2}>
          <ToolbarButton
            icon={<IconHighlight size={16} />}
            label='Highlight'
            active={active.highlight}
            onClick={() => editor.chain().focus().toggleHighlight().run()}
          />
          <Popover
            opened={colorPopoverOpened}
            onChange={setColorPopoverOpened}
            position='bottom'
            trapFocus
            returnFocus
            withArrow
          >
            <ToolbarButton
              popover
              icon={<IconColorPicker size={16} />}
              label='Text Color'
              onClick={() => setColorPopoverOpened(!colorPopoverOpened)}
            />
            <Popover.Dropdown className={popoverFocus}>
              <Stack gap='xs'>
                <Text size='sm' fw={500}>
                  Text Color
                </Text>
                <SimpleGrid cols={4} spacing={4}>
                  {TEXT_COLORS.map(({ color, label }) => (
                    <Tooltip key={color} label={label} position='top' withArrow>
                      <ColorSwatch
                        component='button'
                        type='button'
                        aria-label={label}
                        aria-pressed={active.color === color}
                        color={color}
                        size={28}
                        onClick={() => setColor(color)}
                        className='cursor-pointer border border-solid border-(--mantine-color-default-border) aria-pressed:border-2 aria-pressed:border-(--mantine-color-blue-5)'
                      />
                    </Tooltip>
                  ))}
                </SimpleGrid>
                <Button
                  size='xs'
                  variant='subtle'
                  color='gray'
                  leftSection={<IconCircleOff size={14} />}
                  onClick={() => setColor(null)}
                >
                  Reset Color
                </Button>
              </Stack>
            </Popover.Dropdown>
          </Popover>
          <ToolbarButton
            icon={<IconClearFormatting size={16} />}
            label='Clear Formatting'
            onClick={() =>
              editor.chain().focus().unsetAllMarks().clearNodes().run()
            }
          />
        </Group>

        <Divider orientation='vertical' />

        {/* Headings */}
        <Group gap={2}>
          <ToolbarButton
            icon={<IconH1 size={16} />}
            label='Heading 1'
            active={active.heading === 1}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 1 }).run()
            }
          />
          <ToolbarButton
            icon={<IconH2 size={16} />}
            label='Heading 2'
            active={active.heading === 2}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 2 }).run()
            }
          />
          <ToolbarButton
            icon={<IconH3 size={16} />}
            label='Heading 3'
            active={active.heading === 3}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 3 }).run()
            }
          />
          <ToolbarButton
            icon={<IconH4 size={16} />}
            label='Heading 4'
            active={active.heading === 4}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 4 }).run()
            }
          />
        </Group>

        <Divider orientation='vertical' />

        {/* Lists */}
        <Group gap={2}>
          <ToolbarButton
            icon={<IconList size={16} />}
            label='Bullet List'
            active={active.bulletList}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          />
          <ToolbarButton
            icon={<IconListNumbers size={16} />}
            label='Numbered List'
            active={active.orderedList}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          />
          <ToolbarButton
            icon={<IconListCheck size={16} />}
            label='Task List'
            active={active.taskList}
            onClick={() => editor.chain().focus().toggleTaskList().run()}
          />
        </Group>

        <Divider orientation='vertical' />

        {/* Block elements */}
        <Group gap={2}>
          <ToolbarButton
            icon={<IconQuote size={16} />}
            label='Blockquote'
            active={active.blockquote}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          />
          <ToolbarButton
            icon={<IconSeparator size={16} />}
            label='Horizontal Rule'
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
          />
          <ToolbarButton
            icon={<IconSourceCode size={16} />}
            label='Code Block'
            active={active.codeBlock}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          />
        </Group>

        <Divider orientation='vertical' />

        {/* Sub/Superscript */}
        <Group gap={2}>
          <ToolbarButton
            icon={<IconSubscript size={16} />}
            label='Subscript'
            active={active.subscript}
            onClick={() => editor.chain().focus().toggleSubscript().run()}
          />
          <ToolbarButton
            icon={<IconSuperscript size={16} />}
            label='Superscript'
            active={active.superscript}
            onClick={() => editor.chain().focus().toggleSuperscript().run()}
          />
        </Group>

        <Divider orientation='vertical' />

        {/* Link */}
        <Group gap={2}>
          <Popover
            opened={linkPopoverOpened}
            onChange={setLinkPopoverOpened}
            position='bottom'
            trapFocus
            returnFocus
            withArrow
          >
            <ToolbarButton
              popover
              icon={<IconLink size={16} />}
              label='Add Link (Ctrl+K)'
              active={active.link}
              onClick={openLinkPopover}
            />
            <Popover.Dropdown className={popoverFocus}>
              <Stack gap='xs'>
                <Text size='sm' fw={500}>
                  Insert Link
                </Text>
                <TextInput
                  aria-label='Link URL'
                  data-autofocus
                  placeholder='https://example.com'
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  size='xs'
                  classNames={{ input: 'min-w-50' }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setLink();
                    }
                  }}
                />
                <Group justify='flex-end' gap='xs'>
                  <Button
                    size='xs'
                    variant='subtle'
                    color='gray'
                    onClick={() => setLinkPopoverOpened(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    size='xs'
                    onClick={setLink}
                    className='bg-(--mantine-color-techGold-5) text-(--mantine-color-navy-5)'
                  >
                    Apply
                  </Button>
                </Group>
              </Stack>
            </Popover.Dropdown>
          </Popover>
          {active.link && (
            <ToolbarButton
              icon={<IconLinkOff size={16} />}
              label='Remove Link'
              onClick={() => editor.chain().focus().unsetLink().run()}
            />
          )}
        </Group>

        <Divider orientation='vertical' />

        {/* Text Alignment */}
        <Group gap={2}>
          <ToolbarButton
            icon={<IconAlignLeft size={16} />}
            label='Align Left'
            active={active.left}
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
          />
          <ToolbarButton
            icon={<IconAlignCenter size={16} />}
            label='Align Center'
            active={active.center}
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
          />
          <ToolbarButton
            icon={<IconAlignJustified size={16} />}
            label='Align Justify'
            active={active.justify}
            onClick={() => editor.chain().focus().setTextAlign('justify').run()}
          />
          <ToolbarButton
            icon={<IconAlignRight size={16} />}
            label='Align Right'
            active={active.right}
            onClick={() => editor.chain().focus().setTextAlign('right').run()}
          />
        </Group>

        <Divider orientation='vertical' />

        {/* Undo/Redo */}
        <Group gap={2}>
          <ToolbarButton
            icon={<IconArrowBackUp size={16} />}
            label='Undo (Ctrl+Z)'
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!active.canUndo}
          />
          <ToolbarButton
            icon={<IconArrowForwardUp size={16} />}
            label='Redo (Ctrl+Y)'
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!active.canRedo}
          />
        </Group>
      </Group>
    </Box>
  );
}
