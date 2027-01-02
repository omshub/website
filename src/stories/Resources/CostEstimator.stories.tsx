import type { Meta, StoryObj } from '@storybook/react';
import { expect, fireEvent, within } from 'storybook/test';
import { studentTools } from '@/components/studentTools';
import type { TuitionHistory } from '@/lib/studentResourceFields';
import CostEstimator from '../../../app/costs/CostEstimator';
import { syntheticSchedule } from '../../../test/fixtures/syntheticSchedule';

const archive = {
  schemaVersion: 1,
  asOf: '2026-12-27',
  entries: [
    {
      term: '202605',
      program: 'cs',
      rate: 22500,
      fee: { threshold: 4, below: 14600, atOrAbove: 36600 },
      source: 'Summer 2026 rates',
    },
    {
      term: '202602',
      program: 'cs',
      rate: 22500,
      fee: { threshold: 4, below: 17600, atOrAbove: 44000 },
      source: 'Spring 2026 rates',
    },
    {
      term: '202508',
      program: 'cs',
      rate: 22000,
      fee: { threshold: 4, below: 17000, atOrAbove: 42000 },
      source: 'Fall 2025 rates',
    },
    {
      term: '202502',
      program: 'cs',
      rate: 21000,
      fee: null,
      source: 'Spring 2025 tuition only',
    },
  ],
} satisfies TuitionHistory;

const meta = {
  title: 'Resources/CostEstimator',
  component: CostEstimator,
  args: {
    terms: syntheticSchedule.terms,
    scheduleAsOf: syntheticSchedule.asOf,
    initialTerm: '203202',
    history: undefined,
  },
  argTypes: { terms: { control: false }, history: { control: false } },
  beforeEach() {
    const { state } = window.history;
    const term = new URLSearchParams(window.location.search).get('term');
    return () => {
      const url = new URL(window.location.href);
      if (term === null) url.searchParams.delete('term');
      else url.searchParams.set('term', term);
      window.history.replaceState(state, '', url);
    };
  },
  render: (args) => (
    <div
      className={`${studentTools.workspace} mx-auto flex max-w-[73rem] flex-col gap-6`}
    >
      <CostEstimator key={args.initialTerm} {...args} />
    </div>
  ),
} satisfies Meta<typeof CostEstimator>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SpringEstimate: Story = {
  play: async ({ canvas }) => {
    const receipt = canvas.getByRole('status');
    await expect(receipt).toHaveTextContent('$310.14');
    await expect(receipt).toHaveTextContent('January 20, 2032 at 4:00 PM ET');
    await expect(receipt).toHaveTextContent(
      'Adding a 3-credit course costs $317.39 more.',
    );
    const card = canvas.getByRole('row', { name: /International card/ });
    await expect(within(card).getByText('$13.18')).toBeVisible();
    await expect(within(card).getByText('$323.32')).toBeVisible();
  },
};

export const SummerFeeThreshold: Story = {
  args: { initialTerm: '203208' },
  play: async ({ canvas, userEvent }) => {
    const receipt = canvas.getByRole('status');
    await expect(receipt).toHaveTextContent('Rates are unavailable');
    await userEvent.selectOptions(canvas.getByLabelText('Term'), '203205');
    await userEvent.selectOptions(canvas.getByLabelText('Program'), 'a');
    await userEvent.selectOptions(
      canvas.getByLabelText('Residency'),
      'outOfState',
    );
    const hours = canvas.getByLabelText('Credit hours');
    await fireEvent.change(hours, { target: { value: '4' } });
    await expect(receipt).toHaveTextContent('Summer 2032 estimate');
    await expect(receipt).toHaveTextContent('Not published');
    await expect(receipt).toHaveTextContent('$859.20');
    await expect(within(receipt).getByText('$19.00')).toBeVisible();
    await expect(
      canvas.getByRole('link', { name: 'Student documents' }),
    ).toHaveAttribute('href', '/documents?term=203205');
  },
};

export const InvalidCreditHours: Story = {
  play: async ({ canvas }) => {
    const hours = canvas.getByLabelText('Credit hours');
    await fireEvent.change(hours, { target: { value: '0' } });
    const webCheck = within(canvas.getByRole('row', { name: /WebCheck/ }));
    await expect(webCheck.getAllByRole('cell', { name: '$0.00' })).toHaveLength(
      2,
    );
    await fireEvent.change(hours, { target: { value: '1.5' } });
    await expect(
      canvas.getByText('Enter whole credit hours, zero or more.'),
    ).toBeVisible();
    await expect(
      canvas.queryByRole('table', { name: /Full payment/ }),
    ).toBeNull();
    await expect(
      canvas.queryByRole('region', { name: 'Cost history' }),
    ).toBeNull();
  },
};

const archiveOnly = {
  terms: [],
  scheduleAsOf: undefined,
  initialTerm: '202605',
  history: archive,
};

export const HistoricalBreakdown: Story = {
  args: archiveOnly,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Breakdown' }));
    await expect(canvas.getByText('Mandatory fee')).toBeVisible();
    await userEvent.selectOptions(
      canvas.getByLabelText('Compare with'),
      '202508',
    );
    const change = canvas.getByRole('group', { name: 'What changed' });
    await expect(change).toHaveTextContent('Tuition +$15.00');
    await expect(change).toHaveTextContent('Fees -$24.00');
    await userEvent.click(canvas.getByText('Amounts and sources by term'));
    const table = within(
      canvas.getByRole('region', { name: 'Cost history table' }),
    );
    await expect(
      table.getByRole('row', { name: /Summer 2025/ }),
    ).toHaveTextContent('No record');
    const spring = within(table.getByRole('row', { name: /Spring 2025/ }));
    await expect(spring.getByText('$630.00')).toBeVisible();
    await expect(spring.getAllByText('Unknown')).toHaveLength(2);
    await expect(
      table.getByRole('row', { name: /Summer 2026/ }),
    ).toHaveTextContent('$821.00');
    await expect(canvas.queryByText('Estimated total')).toBeNull();
  },
};

export const TuitionWithoutArchivedFees: Story = {
  args: archiveOnly,
  play: async ({ canvas, userEvent }) => {
    const program = canvas.getByLabelText('Program');
    await userEvent.selectOptions(program, 'cy');
    await expect(canvas.getByLabelText('Historical term')).toBeDisabled();
    await expect(
      canvas.getByText('No historical rates for this program.'),
    ).toBeVisible();
    await userEvent.selectOptions(program, 'cs');
    const compare = canvas.getByLabelText('Compare with');
    await expect(
      within(compare).queryByRole('option', { name: 'Spring 2025' }),
    ).toBeNull();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Tuition per credit' }),
    );
    await userEvent.selectOptions(compare, '202502');
    const delta = canvas.getByRole('group', {
      name: 'Change from comparison term',
    });
    await expect(delta).toHaveTextContent('+$15.00');
    await expect(delta).toHaveTextContent('+7.1% per credit');
  },
};
