import type { Meta, StoryObj } from '@storybook/react';
import { expect, fireEvent, waitFor } from 'storybook/test';
import { studentTools } from '@/components/studentTools';
import type { StudentGuides } from '@/lib/studentResourceFields';
import DocumentsContent from '../../../app/documents/DocumentsContent';
import GuideSearch from '../../../app/documents/GuideSearch';

const library = {
  schemaVersion: 1,
  guides: [
    {
      slug: 'first-term',
      title: 'Plan your first term',
      topic: 'Planning',
      summary: 'Choose a course load that fits your week.',
      programs: ['cs', 'a', 'cy'],
      term: null,
      verifiedOn: '2026-12-15',
      sources: ['Student handbook'],
      sections: [
        {
          heading: 'Compare workloads',
          paragraphs: [
            'Check weekly study hours alongside major project dates.',
          ],
        },
        {
          heading: 'Prepare alternatives',
          paragraphs: ['Save a backup course in case your first choice fills.'],
        },
      ],
      related: ['/course', '/recents'],
    },
    {
      slug: 'registration',
      title: 'Registration checklist',
      topic: 'Planning',
      summary: 'Prepare for your registration window.',
      programs: ['cs', 'a', 'cy'],
      term: '202702',
      verifiedOn: '2026-12-16',
      sources: ['Registration guide'],
      sections: [
        {
          heading: 'Find your time ticket',
          paragraphs: ['Check your start time and resolve registration holds.'],
        },
        {
          heading: 'Join the waitlist',
          paragraphs: [
            'Choose a section. Check your position on the waitlist.',
          ],
        },
      ],
      related: ['/schedule'],
    },
    {
      slug: 'payment',
      title: 'Pay tuition and fees',
      topic: 'Finances',
      summary: 'Review charges and choose a payment method.',
      programs: ['cs', 'a', 'cy'],
      term: '202702',
      verifiedOn: '2026-12-17',
      sources: ['Payment guide'],
      sections: [
        {
          heading: 'Check the deadline',
          paragraphs: ['Allow time for your payment to post.'],
        },
      ],
      related: ['/costs'],
    },
  ],
} satisfies StudentGuides;

const meta = {
  title: 'Resources/GuideSearch',
  component: DocumentsContent,
  subcomponents: { GuideSearch },
  args: { library },
  argTypes: { library: { control: false } },
  beforeEach() {
    const { state } = window.history;
    const { hash } = window.location;
    return () => {
      const url = new URL(window.location.href);
      url.hash = hash;
      window.history.replaceState(state, '', url);
    };
  },
  render: (args) => (
    <div className={`${studentTools.workspace} mx-auto max-w-[73rem]`}>
      <DocumentsContent {...args} />
    </div>
  ),
} satisfies Meta<typeof DocumentsContent>;

export default meta;
type Story = StoryObj<typeof meta>;

export const BrowseByTopic: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('link', { name: 'Finances' }));
    const input = canvas.getByRole('combobox', { name: 'Search guides' });
    await expect(input).toHaveFocus();
    await expect(input).toHaveAttribute('placeholder', 'Search Finances');
    await expect(canvas.getByRole('option')).toHaveTextContent(
      'Pay tuition and fees',
    );
    await userEvent.click(
      canvas.getByRole('button', { name: 'Browse 3 guides' }),
    );
    await expect(
      canvas.getByRole('option', { name: /Registration checklist/ }),
    ).toBeVisible();
    await userEvent.keyboard('{ArrowUp}');
    const last = canvas.getByRole('option', { name: /Pay tuition and fees/ });
    await expect(input).toHaveAttribute('aria-activedescendant', last.id);
    await expect(last).toHaveAttribute('aria-selected', 'true');
  },
};

export const SectionSuggestions: Story = {
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('combobox', { name: 'Search guides' });
    await userEvent.click(input);
    await fireEvent.change(input, { target: { value: 'study hours' } });
    const section = canvas.getByRole('option', { name: /Compare workloads/ });
    await expect(section).toHaveTextContent(
      'Check weekly study hours alongside major project dates.',
    );
    await expect(section).toHaveAttribute('href', '#section-0-first-term');
    await userEvent.keyboard('{ArrowDown}');
    await expect(input).toHaveAttribute('aria-activedescendant', section.id);
    await expect(section).toHaveAttribute('aria-selected', 'true');
  },
};

export const KeyboardSectionJump: Story = {
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('combobox', { name: 'Search guides' });
    await userEvent.keyboard('{Alt>}[KeyG]{/Alt}');
    await expect(input).toHaveFocus();
    await fireEvent.change(input, { target: { value: 'waitlist' } });
    await userEvent.keyboard('{ArrowDown}');
    const section = canvas.getByRole('option', { name: /Join the waitlist/ });
    await expect(input).toHaveAttribute('aria-activedescendant', section.id);
    await expect(section).toHaveTextContent(
      'Check your position on the waitlist.',
    );
    await expect(section).not.toHaveTextContent('Choose a section.');
    await expect(section).toHaveAttribute('href', '#section-1-registration');
    await userEvent.keyboard('{Enter}');
    await waitFor(() =>
      expect(window.location.hash).toBe('#section-1-registration'),
    );
    await expect(
      canvas.getByRole('heading', { name: 'Join the waitlist' }),
    ).toBeVisible();
    await expect(canvas.queryByRole('listbox')).toBeNull();
    await expect(input).toHaveValue('');
  },
};

export const NoMatches: Story = {
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('combobox', { name: 'Search guides' });
    await userEvent.click(input);
    await fireEvent.change(input, { target: { value: 'parking' } });
    await expect(canvas.getByRole('status')).toHaveTextContent('No matches');
    await userEvent.keyboard('{Escape}');
    await expect(input).toHaveFocus();
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await expect(input).toHaveValue('parking');
    await userEvent.click(input);
    await expect(canvas.getByRole('status')).toHaveTextContent('No matches');
    await expect(canvas.queryByRole('option')).toBeNull();
  },
};
