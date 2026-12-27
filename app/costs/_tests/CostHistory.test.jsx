import { fireEvent, render, screen, within } from '@testing-library/react';
import CostHistory from '../CostHistory';

const rate = { inState: 22700, outOfState: 23600, outOfCountry: 24800 };
const fee = { threshold: 4, below: 21200, atOrAbove: 53100 };
const terms = [
  {
    term: '202705',
    rates: { cs: rate },
    fee: { ...fee, below: 18300, atOrAbove: 45500 },
  },
  { term: '202702', rates: { cs: rate }, fee },
  { term: '202608', rates: { cs: rate }, fee },
];
const spring = {
  term: '202602',
  program: 'cs',
  rate: 22500,
  fee: { threshold: 4, below: 17600, atOrAbove: 44000 },
  source: 'GT Bursar, Spring 2026 OMSCS',
};
const history = {
  schemaVersion: 1,
  asOf: '2026-12-27',
  entries: [
    {
      ...spring,
      term: '202605',
      source: 'GT Bursar, Summer 2026 OMSCS',
      fee: { threshold: 4, below: 14600, atOrAbove: 36600 },
    },
    spring,
    { ...spring, term: '202508', source: 'GT Bursar, Fall 2025 OMSCS' },
  ],
};
const props = {
  terms,
  history,
  program: 'cs',
  residency: 'inState',
  credits: 3,
  selected: '202702',
  scheduleAsOf: '2026-12-26',
};

function openTable() {
  fireEvent.click(screen.getByText('Amounts and sources by term'));
  return within(screen.getByRole('table'));
}

test('compares like seasons by default and lets students compare a different term and metric', () => {
  render(<CostHistory {...props} />);
  const period = screen.getByRole('combobox', { name: 'Compare with' });
  expect(period).toHaveValue('202602');
  expect(screen.getByText('+$42.00 (+4.9%)')).toBeVisible();
  const chart = within(screen.getByRole('group', { name: 'Term comparison' }));
  const terms = chart.getAllByRole('button');
  expect(terms[0]).toHaveAccessibleName(/^Fall 2025:/);
  expect(terms.at(-1)).toHaveAccessibleName(/^Summer 2027:/);
  const summer = chart.getByRole('button', {
    name: 'Summer 2026: $675.00 tuition + $146.00 fee = $821.00',
  });
  fireEvent.mouseEnter(summer);
  expect(screen.getByText('Summer 2026:').parentElement).toHaveTextContent(
    '$675.00 tuition + $146.00 fee = $821.00',
  );
  expect(period).toHaveValue('202602');
  fireEvent.click(summer);
  expect(summer).toHaveFocus();
  expect(summer).toHaveAttribute('aria-pressed', 'true');
  expect(period).toHaveValue('202605');
  expect(screen.getByText('+$72.00 (+8.8%)')).toBeVisible();
  fireEvent.keyDown(summer, { key: 'ArrowLeft' });
  const spring = chart.getByRole('button', { name: /Spring 2026:/ });
  expect(spring).toHaveFocus();
  expect(screen.getByText('Spring 2026:').parentElement).toHaveTextContent(
    '$675.00 tuition + $176.00 fee = $851.00',
  );
  fireEvent.keyDown(spring, { key: 'Home' });
  expect(terms[0]).toHaveFocus();
  fireEvent.keyDown(terms[0], { key: 'End' });
  expect(terms.at(-1)).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: 'Tuition per credit' }));
  expect(screen.getByText('+$2.00 (+0.9%) per credit')).toBeVisible();
  expect(summer).toHaveAccessibleName(/[$]225.00 per credit/);
  const table = openTable();
  expect(table.getByRole('row', { name: /Spring 2026/ })).toHaveTextContent(
    'December 27, 2026',
  );
  expect(table.getByRole('row', { name: /Spring 2027/ })).toHaveTextContent(
    'December 26, 2026',
  );
  expect(table.getByRole('row', { name: /Summer 2027/ })).toHaveTextContent(
    '$227.00$681.00$183.00$864.00',
  );
  expect(table.getByRole('row', { name: /Fall 2025/ })).toHaveTextContent(
    '$225.00$675.00$176.00$851.00',
  );
});

test('preserves missing records, rates and fees without interpolating or borrowing another program', () => {
  const partial = {
    ...history,
    entries: [
      {
        ...spring,
        rate: { inState: 22500, outOfState: null, outOfCountry: null },
      },
      { ...spring, term: '202505', fee: null, source: 'Archived tuition' },
      { ...spring, program: 'cy', term: '202402', source: 'Another program' },
    ],
  };
  render(<CostHistory {...props} residency='outOfState' history={partial} />);
  const chart = within(screen.getByRole('group', { name: 'Term comparison' }));
  fireEvent.click(
    chart.getByRole('button', {
      name: 'Summer 2025: $675.00 tuition, fee unknown',
    }),
  );
  expect(screen.getByText('Summer 2025:').parentElement).toHaveTextContent(
    '$675.00 tuition, fee unknown',
  );
  expect(
    chart.getByRole('button', { name: 'Spring 2026: Rate unknown' }),
  ).not.toHaveAttribute('aria-pressed');
  expect(
    chart.getByRole('button', { name: 'Fall 2025: No record' }),
  ).not.toHaveAttribute('aria-pressed');
  expect(
    screen.queryByRole('option', { name: 'Summer 2025' }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Tuition per credit' }));
  expect(
    screen.getByRole('option', { name: 'Summer 2025' }),
  ).toBeInTheDocument();
  const table = openTable();
  expect(table.getByRole('row', { name: /Summer 2025/ })).toHaveTextContent(
    '$225.00$675.00UnknownUnknownArchived tuition',
  );
  expect(table.getByRole('row', { name: /Fall 2025/ })).toHaveTextContent(
    'No record',
  );
  expect(table.getByRole('row', { name: /Spring 2026/ })).not.toHaveTextContent(
    '$',
  );
  expect(table.queryByText('Spring 2024')).not.toBeInTheDocument();
});

test('never replaces a current charge and keeps genuine zero-credit totals', () => {
  const overlapping = { ...history, entries: [{ ...spring, term: '202702' }] };
  const { rerender } = render(<CostHistory {...props} history={overlapping} />);
  const table = openTable();
  expect(table.getByRole('row', { name: /Spring 2027/ })).toHaveTextContent(
    '$227.00$681.00$212.00$893.00',
  );
  rerender(<CostHistory {...props} credits={0} />);
  expect(screen.getByRole('combobox', { name: 'Compare with' })).toHaveValue(
    '202602',
  );
  expect(screen.queryByText(/%|NaN|Infinity/)).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', {
      name: 'Spring 2026: $0.00 tuition + $0.00 fee = $0.00',
    }),
  ).toBeVisible();
  expect(table.getByRole('row', { name: /Spring 2026/ })).toHaveTextContent(
    '$225.00$0.00$0.00$0.00',
  );
});
