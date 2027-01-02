import type { Meta, StoryObj } from '@storybook/react';
import { expect, fireEvent, fn, within } from 'storybook/test';
import { courseSpecializations } from '../../../app/_components/coursePrograms';
import ScheduleContent from '../../../app/schedule/_components/ScheduleContent';
import { courseStats, initialData, serveSchedule } from './fixtures';

const scheduleRequest = fn<(path: string) => void>();

const meta = {
  title: 'Schedule/ScheduleContent',
  component: ScheduleContent,
  parameters: { layout: 'fullscreen', docs: { story: { inline: false } } },
  args: { initialData, courseStats, specializations: courseSpecializations },
  argTypes: {
    specializations: { control: false },
    initialData: { control: false },
    courseStats: { control: false },
  },
  beforeEach() {
    scheduleRequest.mockClear();
    return serveSchedule({
      onRequest(path) {
        if (path !== '/api/course-data/static/specializations.json') {
          scheduleRequest(path);
        }
      },
    });
  },
} satisfies Meta<typeof ScheduleContent>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PublishedSections: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText(/Last checked: .*12:30:00 PM EDT/),
    ).toBeVisible();
    await expect(
      canvas.getByText(/Last changed: .*12:00:00 PM EDT/),
    ).toBeVisible();
    const waitlisted = within(canvas.getByRole('row', { name: /27511/ }));
    await expect(waitlisted.getByText('1 seat left')).toBeVisible();
    await expect(waitlisted.getByText('Waitlist')).toBeVisible();
    await expect(waitlisted.getByText('12')).toBeVisible();
    await expect(canvas.getByRole('row', { name: /27512/ })).toHaveTextContent(
      'Open',
    );
    const limited = within(canvas.getByRole('row', { name: /28601/ }));
    await expect(limited.getByText('Limited')).toBeVisible();
    await expect(limited.getByText('22h/wk')).toBeVisible();

    const unreviewed = within(canvas.getByRole('row', { name: /29018/ }));
    await expect(unreviewed.getByText('Closed')).toBeVisible();
    await expect(unreviewed.getByText('TBA')).toBeVisible();
    await expect(unreviewed.getAllByText('—')).toHaveLength(3);
    await expect(scheduleRequest).not.toHaveBeenCalled();
  },
};

export const SortByWorkload: Story = {
  play: async ({ canvas, userEvent }) => {
    const sort = canvas.getByRole('button', { name: 'Workload' });
    const results = within(canvas.getByRole('rowgroup'));
    await userEvent.click(sort);
    await expect(results.getAllByRole('row')[0]).toHaveTextContent('CS-6250');
    await expect(results.getAllByRole('row').at(-1)).toHaveTextContent(
      'CS-6603',
    );
    await userEvent.click(sort);
    await expect(results.getAllByRole('row')[0]).toHaveTextContent('CS-6515');
    await expect(results.getAllByRole('row').at(-1)).toHaveTextContent(
      'CS-6603',
    );
  },
};

export const SwitchProgram: Story = {
  play: async ({ canvas, userEvent }) => {
    const program = canvas.getByRole('combobox', { name: 'Program' });
    await expect(program).toHaveValue('OMSCS');
    await userEvent.click(program);
    await userEvent.click(
      await within(document.body).findByRole('option', { name: 'OMSA' }),
    );
    await expect(canvas.getByText('27514')).toBeVisible();
    await expect(canvas.queryByText('27511')).toBeNull();
    await expect(canvas.queryByRole('link', { name: 'MGT-6033' })).toBeNull();
    await userEvent.click(program);
    await userEvent.click(
      await within(document.body).findByRole('option', { name: 'OMSCY' }),
    );
    await expect(canvas.getByText('27515')).toBeVisible();
    await expect(canvas.queryByText('27514')).toBeNull();
    await expect(scheduleRequest).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole('combobox', { name: 'Semester' }));
    await userEvent.click(
      await within(document.body).findByRole('option', { name: 'Summer 2025' }),
    );
    await expect(
      await canvas.findByText(/OMSCY sections are not published/),
    ).toBeVisible();
    await expect(scheduleRequest).toHaveBeenCalledTimes(1);
  },
};

export const AnalyticsAndCybersecurityTracks: Story = {
  play: async ({ canvas, userEvent }) => {
    const choose = async (label: string, name: string) => {
      await userEvent.click(canvas.getByRole('combobox', { name: label }));
      await userEvent.click(
        await within(document.body).findByRole('option', { name }),
      );
    };
    await choose('Program', 'OMSA');
    await choose('Specialization', 'Business Analytics');
    const [core, electives] = canvas.getAllByRole('table');
    await expect(within(core).getByText('CSE-6040')).toBeVisible();
    await expect(within(electives).getByText('MGT-6033')).toBeVisible();

    await choose('Program', 'OMSCY');
    await expect(canvas.getAllByRole('table')).toHaveLength(1);
    await expect(canvas.getByText('27516')).toBeVisible();
    await choose('Specialization', 'Cyber-Physical Systems');
    await expect(canvas.getByText('27515')).toBeVisible();
    await expect(canvas.queryByText('27516')).toBeNull();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Clear specialization' }),
    );
    await expect(canvas.getByText('27516')).toBeVisible();
    await expect(canvas.getByText('27515')).toBeVisible();
    await expect(canvas.getAllByRole('table')).toHaveLength(1);
    await expect(scheduleRequest).not.toHaveBeenCalled();
  },
};

export const FilterByCrn: Story = {
  play: async ({ canvas }) => {
    const search = canvas.getByRole('textbox', { name: 'Search' });
    const results = within(canvas.getByRole('rowgroup'));
    await fireEvent.change(search, { target: { value: '2751' } });
    await expect(results.getAllByRole('row')).toHaveLength(2);
    await fireEvent.change(search, { target: { value: '27512' } });
    await expect(results.getByRole('row')).toHaveTextContent('Taylor Brooks');
    await expect(
      results.getByRole('button', { name: 'Copy CRN 27512 to clipboard' }),
    ).toBeVisible();
    await expect(results.queryByText('27511')).not.toBeInTheDocument();
    await expect(scheduleRequest).not.toHaveBeenCalled();
  },
};

export const NoResults: Story = {
  play: async ({ canvas }) => {
    await fireEvent.change(canvas.getByRole('textbox', { name: 'Search' }), {
      target: { value: '99999' },
    });
    await expect(
      canvas.getByRole('heading', { name: 'No courses found' }),
    ).toBeVisible();
    await expect(canvas.getByText('0 sections')).toBeVisible();
    await expect(canvas.queryByRole('button', { name: /Copy CRN/ })).toBeNull();
  },
};

export const SpecializationAfterFoundationalFilter: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText('Foundational courses only'));
    await expect(canvas.queryByText('CS-6603')).not.toBeInTheDocument();
    await userEvent.click(
      canvas.getByRole('combobox', { name: 'Specialization' }),
    );
    await userEvent.click(
      await within(document.body).findByRole('option', {
        name: 'Machine Learning',
      }),
    );
    await expect(
      canvas.getByRole('heading', { name: 'Core Courses' }),
    ).toBeVisible();
    await expect(
      canvas.getByRole('heading', { name: 'Elective Courses' }),
    ).toBeVisible();
    const [core, electives] = canvas.getAllByRole('table');
    await expect(within(core).getByText('CS-6515')).toBeVisible();
    await expect(within(electives).getByText('CS-6603')).toBeVisible();
    await expect(canvas.queryAllByText('CS-6250')).toHaveLength(0);
  },
};

export const PreviousSemester: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: 'Semester' }));
    await userEvent.click(
      await within(document.body).findByRole('option', { name: 'Summer 2025' }),
    );
    await expect(await canvas.findByText('14208')).toBeVisible();
    await expect(canvas.getByText('108 / 120')).toBeVisible();
    await expect(canvas.queryByText('27511')).not.toBeInTheDocument();
    await expect(
      canvas.queryByRole('columnheader', { name: 'Status' }),
    ).toBeNull();
    await expect(canvas.queryByText(/seats? left/)).not.toBeInTheDocument();
    await expect(scheduleRequest).toHaveBeenCalledTimes(1);
    await expect(scheduleRequest).toHaveBeenCalledWith(
      '/api/course-data/data/202505.json',
    );
  },
};
