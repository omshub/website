import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, fireEvent } from 'storybook/test';
import { Container } from '@mantine/core';
import { studentTools } from '@/components/studentTools';
import Worksheet, { type PlannerData } from '../../../app/planner/Worksheet';
import type { Plan } from '../../../app/planner/_lib';
import type { CourseId } from '../../../app/planner/_lib/courses';

const empty = {
  program: 'cs',
  track: 'ai',
  study: { start: '202702', pace: 2, breaks: [] },
  target: 35,
  items: [],
} satisfies Plan;

const planned = {
  ...empty,
  items: [
    { courseId: 'CS-6300', term: '202702', completed: true },
    { courseId: 'CS-7637', term: '202708', completed: false },
    { courseId: 'CS-7641', term: '202708', completed: false },
    { courseId: 'CS-6750', term: '202802', completed: false },
  ],
  shortlist: ['CS-6515', 'CS-6601'],
} satisfies Plan;

const workloads = {
  'CS-6300': 9,
  'CS-6515': 16,
  'CS-6750': 14,
  'CS-7637': 12,
  'CS-7641': 19,
  'ISYE-6501': 10,
  'MGT-6201': 8,
  'ISYE-6740': 15,
} satisfies Partial<Record<CourseId, number>>;

function InMemoryWorksheet({
  initialPlan,
  ...data
}: PlannerData & { initialPlan: Plan }) {
  const [plan, setPlan] = useState(initialPlan);
  return (
    <Container
      size='xl'
      py='md'
      className={`${studentTools.workspace} wrap-anywhere`}
    >
      <Worksheet {...data} browserPlan plan={plan} update={setPlan} />
    </Container>
  );
}

const meta = {
  title: 'Planner/Worksheet',
  component: InMemoryWorksheet,
  parameters: { layout: 'fullscreen' },
  args: { initialPlan: planned, schedule: null, workloads },
  argTypes: { initialPlan: { control: false } },
  beforeEach() {
    // The worksheet projects unfilled slots from the current Georgia semester.
    const clock = globalThis.Date;
    globalThis.Date = new Proxy(clock, {
      construct(target, args) {
        return Reflect.construct(
          target,
          args.length ? args : ['2027-02-15T17:00:00Z'],
        );
      },
    });
    return () => {
      globalThis.Date = clock;
    };
  },
} satisfies Meta<typeof InMemoryWorksheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PlannedWithPartialTuition: Story = {
  args: {
    schedule: {
      schemaVersion: 1,
      asOf: '2027-02-15',
      terms: [
        {
          term: '202708',
          rates: {
            cs: { inState: 20000, outOfState: 21000, outOfCountry: 22000 },
            a: { inState: 30000, outOfState: 31000, outOfCountry: 32000 },
            cy: { inState: 35000, outOfState: 36000, outOfCountry: 37000 },
          },
          fee: { threshold: 6, below: 8000, atOrAbove: 16000 },
          paymentDeadline: null,
        },
      ],
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.selectOptions(
      canvas.getByLabelText('Residency for estimates'),
      'inState',
    );
    const cost = canvas.getByRole('region', { name: 'Current plan cost' });
    await expect(cost).toHaveTextContent('Partial subtotal');
    await expect(cost).toHaveTextContent('$1,360.00');
    await expect(cost).toHaveTextContent('1 of 3 semesters priced.');
    await expect(cost).toHaveTextContent(
      'Rates unavailable for Spring 2027, Spring 2028.',
    );
    await expect(
      canvas.getByRole('button', { name: 'Clear plan' }),
    ).toBeEnabled();
  },
};

export const Empty: Story = {
  args: { initialPlan: empty },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('region', { name: 'Program timeline' }),
    ).toHaveTextContent('0 of 10 courses complete · 0 planned · 10 to place');
    await expect(
      canvas.getByRole('heading', { name: 'Estimated finish: Summer 2028' }),
    ).toBeVisible();
    await expect(
      canvas.queryByRole('button', { name: 'Clear plan' }),
    ).toBeNull();
  },
};

export const OverTargetAndMissingHours: Story = {
  args: {
    initialPlan: {
      ...planned,
      target: 25,
      shortlist: ['CS-6515'],
      items: [
        ...planned.items,
        { courseId: 'CS-6601', term: '202802', completed: false },
      ],
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Detailed' }));
    await expect(
      canvas.getByRole('button', { name: 'Edit Fall 2027' }),
    ).toHaveTextContent('31 h/week · 25 h target · 6 h over target');
    const spring = canvas.getByRole('button', { name: 'Edit Spring 2028' });
    await expect(spring).toHaveTextContent('Hours unknown');
    await expect(spring).toHaveTextContent('At least 14 h/week');
  },
};

export const ThreeSemestersOff: Story = {
  args: {
    initialPlan: {
      ...empty,
      study: { ...empty.study, breaks: ['202705', '202708', '202802'] },
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Edit breaks' }));
    await userEvent.click(
      canvas.getByRole('button', { name: 'Reopen Summer 2027: Off' }),
    );
    await expect(
      canvas.queryByRole('link', { name: 'readmission' }),
    ).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Undo' }));
    await expect(
      canvas.getByRole('link', { name: 'readmission' }),
    ).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: 'Reopen Summer 2027: Off' }),
    ).toBeVisible();
  },
};

export const AddFirstCourse: Story = {
  args: { initialPlan: empty },
  play: async ({ canvas, userEvent }) => {
    const search = canvas.getByRole('searchbox', { name: 'Search courses' });
    await userEvent.click(search);
    await fireEvent.change(search, { target: { value: 'CS6515' } });
    await userEvent.keyboard('{Enter}');
    await expect(
      canvas.getByRole('heading', { name: /Compare CS 6515/ }),
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Add to Fall 2027' }),
    );
    const fall = canvas.getByRole('region', { name: 'Fall 2027' });
    await expect(fall).toHaveTextContent('CS 6515');
    await expect(fall).toHaveTextContent('16 h/week');
    await expect(
      canvas.getByRole('region', { name: 'Program timeline' }),
    ).toHaveTextContent('0 of 10 courses complete · 1 planned · 9 to place');
  },
};

export const MobileAnalytics: Story = {
  globals: { viewport: { value: 'mobile1' } },
  args: {
    initialPlan: {
      program: 'a',
      track: 'computational',
      study: { ...empty.study, skipSummers: true },
      target: 20,
      items: [
        { courseId: 'ISYE-6501', term: '202702', completed: false },
        { courseId: 'MGT-6201', term: '202702', completed: false },
        { courseId: 'ISYE-6740', term: '202708', completed: false },
      ],
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'Edit Summer 2027' }),
    ).toHaveTextContent('Off');
    await expect(
      canvas.getByRole('button', { name: 'Edit Spring 2027' }),
    ).toHaveTextContent('18h total');
  },
};
