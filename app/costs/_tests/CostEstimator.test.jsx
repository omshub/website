import { MantineProvider } from '@mantine/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { fireEvent, render, screen, within } from '@testing-library/react';
import CostEstimator from '../CostEstimator';
import { estimateCost } from '../pricing';
import { defaultTerm } from '../term';
import { syntheticSchedule } from '../../../test/fixtures/syntheticSchedule';

const { terms } = syntheticSchedule;

test('before hydration controls cannot diverge from the displayed amount', () => {
  const root = document.createElement('div');
  root.innerHTML = renderToStaticMarkup(
    <MantineProvider>
      <CostEstimator terms={terms} initialTerm='203202' />
    </MantineProvider>,
  );
  const page = within(root);
  expect(page.getByRole('spinbutton', { name: 'Credit hours' })).toHaveValue(3);
  expect(page.getByRole('status')).toHaveTextContent('$310.14');
  expect(
    page.getByRole('row', { name: /International card/ }),
  ).toHaveTextContent('$13.18$323.32');
  expect(page.getByRole('combobox', { name: 'Compare with' })).toBeDisabled();
  for (const control of root.querySelectorAll('button, input, select')) {
    expect(control).toBeDisabled();
  }
  expect(page.getByText(/Enable JavaScript/).closest('noscript')).toBeNull();
  expect(root.querySelector('summary')).toHaveTextContent(
    'Amounts and sources by term',
  );
});

function calculator(history) {
  window.history.replaceState(null, '', '/costs?term=203202&lang=es');
  render(
    <MantineProvider>
      <CostEstimator
        terms={terms}
        history={history}
        initialTerm='203202'
        lang='es'
      />
    </MantineProvider>,
  );
  return within(screen.getByRole('status'));
}

function select(name, value) {
  fireEvent.change(screen.getByRole('combobox', { name }), {
    target: { value },
  });
}

function hours(value) {
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Credit hours' }), {
    target: { value },
  });
}

function payments() {
  const table = screen.getByRole('table', { name: /Full payment/ });
  return within(table)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);
}

test('full payment adds one rounded service fee to tuition and the term fee', () => {
  const term = {
    ...terms[1],
    rates: { cs: { inState: 22700, outOfState: 50, outOfCountry: 200 } },
    fee: { threshold: 4, below: 21200, atOrAbove: 53100 },
  };
  render(
    <MantineProvider>
      <CostEstimator terms={[term]} initialTerm={term.term} />
    </MantineProvider>,
  );
  expect(payments()).toEqual([
    '$0.00',
    '$893.00',
    '$26.79',
    '$919.79',
    '$37.95',
    '$930.95',
  ]);
  hours('1');
  select('Residency', 'outOfState');
  expect(payments()).toEqual([
    '$0.00',
    '$212.50',
    '$6.38',
    '$218.88',
    '$9.03',
    '$221.53',
  ]);
  select('Residency', 'outOfCountry');
  expect(payments()).toEqual([
    '$0.00',
    '$214.00',
    '$6.42',
    '$220.42',
    '$9.10',
    '$223.10',
  ]);
});

test('an unavailable rate clears the comparison until a priced selection returns', () => {
  const term = {
    ...terms[1],
    rates: {
      ...terms[1].rates,
      cs: { ...terms[1].rates.cs, outOfState: null },
    },
  };
  render(
    <MantineProvider>
      <CostEstimator terms={[term]} initialTerm={term.term} />
    </MantineProvider>,
  );
  expect(payments()).toContain('$323.32');
  select('Residency', 'outOfState');
  expect(screen.queryByRole('table', { name: /Full payment/ })).toBeNull();
  select('Residency', 'inState');
  expect(payments()).toContain('$323.32');
  hours('3000000000');
  expect(screen.queryByRole('table', { name: /Full payment/ })).toBeNull();
  expect(screen.getByText(/too large to compare/)).toBeVisible();
});

test('payments follow the credit band, program, residency and term together', () => {
  calculator();
  hours('0');
  expect(payments()).toEqual(Array(6).fill('$0.00'));
  hours('4');
  expect(payments()).toEqual([
    '$0.00',
    '$427.51',
    '$12.83',
    '$440.34',
    '$18.17',
    '$445.68',
  ]);
  select('Program', 'a');
  select('Residency', 'outOfState');
  select('Term', '203205');
  expect(payments()).toEqual([
    '$0.00',
    '$859.20',
    '$25.78',
    '$884.98',
    '$36.52',
    '$895.72',
  ]);
});

test.each([
  ['0', '$0.00', '$0.00', '$0.00'],
  ['1', '$100.01', '$10.11', '$110.12'],
  ['3', '$300.03', '$10.11', '$310.14'],
  ['4', '$400.04', '$27.47', '$427.51'],
  ['5', '$500.05', '$27.47', '$527.52'],
  ['6', '$600.06', '$27.47', '$627.53'],
])(
  '%s credits charge a single applicable fee',
  (credits, tuition, fee, total) => {
    const receipt = calculator();
    hours(credits);
    expect(
      receipt.getAllByRole('definition').map((el) => el.textContent),
    ).toEqual([total, tuition, fee]);
  },
);

test('adding a course includes the change of tier, not a second fee', () => {
  const receipt = calculator();
  expect(
    screen.getByRole('spinbutton', { name: 'Credit hours' }),
  ).toBeEnabled();
  expect(screen.queryByText(/Enable JavaScript/)).toBeNull();
  expect(receipt.getByText(/3-credit course/)).toHaveTextContent('$317.39');
  expect(screen.getByText(/At 4 credits/)).toHaveTextContent(
    'the fee rises by $17.36 from $10.11 to $27.47',
  );
  expect(
    screen.getByRole('link', { name: 'Plan a course load' }),
  ).toHaveAttribute('href', '/planner');
  select('Program', 'a');
  select('Residency', 'outOfState');
  expect(receipt.getByText('$640.26')).toBeVisible();
  select('Program', 'cy');
  expect(screen.getByRole('combobox', { name: 'Program' })).toHaveDisplayValue(
    'OMSCY',
  );
  select('Residency', 'outOfCountry');
  expect(receipt.getByText('$970.38')).toBeVisible();
  hours('5');
  select('Term', '203205');
  expect(receipt.getByText('$1,619.45')).toBeVisible();
  expect(window.location.search).toBe('?term=203205&lang=es');
  expect(
    screen.getByRole('link', { name: 'Student documents' }),
  ).toHaveAttribute('href', '/documents?term=203205&lang=es');
});

test('the receipt, chart and table apply one set of selections to each schedule', () => {
  const receipt = calculator({
    schemaVersion: 1,
    asOf: '2026-12-27',
    entries: [
      {
        term: '202605',
        program: 'a',
        rate: { inState: null, outOfState: 30000, outOfCountry: null },
        fee: { threshold: 4, below: 14600, atOrAbove: 36600 },
        source: 'Archived summer rates',
      },
    ],
  });
  select('Program', 'a');
  select('Residency', 'outOfState');
  select('Term', '203205');
  hours('4');
  expect(receipt.getByText('$859.20')).toBeVisible();
  select('Compare with', '202605');
  expect(
    screen.getByRole('group', { name: 'Change from comparison term' }),
  ).toHaveTextContent('-$706.80-45.1%');
  expect(screen.getByRole('group', { name: 'What changed' })).toHaveTextContent(
    'Tuition -$359.80Fees -$347.00',
  );
  expect(
    screen.getByRole('group', { name: 'What changed' }).parentElement,
  ).toHaveTextContent('Summer 2026 $1,566.00');
  fireEvent.click(screen.getByText('Amounts and sources by term'));
  const table = within(
    screen.getByRole('region', { name: 'Cost history table' }),
  );
  expect(table.getByRole('row', { name: /Summer 2032/ })).toHaveTextContent(
    '$210.05$840.20$19.00$859.20',
  );
  expect(table.getByRole('row', { name: /Summer 2026/ })).toHaveTextContent(
    '$300.00$1,200.00$366.00$1,566.00',
  );
  expect(window.location.search).toBe('?term=203205&lang=es');
});

test('the archive remains interactive without using a past term as a current estimate', () => {
  const history = {
    schemaVersion: 1,
    asOf: '2026-12-27',
    entries: [
      {
        term: '202605',
        program: 'cs',
        rate: 22500,
        fee: { threshold: 4, below: 14600, atOrAbove: 36600 },
        source: 'Summer rates',
      },
      {
        term: '202602',
        program: 'cs',
        rate: 22500,
        fee: { threshold: 4, below: 17600, atOrAbove: 44000 },
        source: 'Spring rates',
      },
    ],
  };
  window.history.replaceState(null, '', '/costs?term=202702');
  render(
    <MantineProvider>
      <CostEstimator terms={[]} history={history} initialTerm='202702' />
    </MantineProvider>,
  );
  expect(
    screen.getByRole('group', { name: 'Change from comparison term' }),
  ).toHaveTextContent('-$30.00-3.5%');
  select('Historical term', '202602');
  hours('6');
  expect(
    screen.getByRole('group', { name: 'Change from comparison term' }),
  ).toHaveTextContent('+$74.00+4.3%');
  expect(
    screen.getByRole('group', { name: 'What changed' }).parentElement,
  ).toHaveTextContent('Summer 2026 $1,716.00');
  expect(screen.queryByText('Estimated total')).not.toBeInTheDocument();
  expect(screen.queryByRole('table', { name: /Full payment/ })).toBeNull();
  expect(window.location.search).toBe('?term=202702');
  select('Program', 'cy');
  expect(
    screen.getByText('No historical rates for this program.'),
  ).toBeVisible();
  expect(
    screen.getByRole('combobox', { name: 'Historical term' }),
  ).toBeDisabled();
});

test('switching to Summer changes the rate and both fees and removes the Spring date', () => {
  const receipt = calculator();
  expect(receipt.getByText('January 20, 2032 at 4:00 PM ET')).toBeVisible();
  select('Term', '203205');
  expect(receipt.getByText(/Final payment deadline/)).toHaveTextContent(
    'Not published',
  );
  expect(receipt.queryByText(/January/)).not.toBeInTheDocument();
  expect(receipt.getByText('$279.33')).toBeVisible();
  hours('4');
  expect(receipt.getByText('$383.44')).toBeVisible();
});

test.each(['', '-1', '1.5', '999999999999999'])(
  'invalid credit input %s clears the estimate',
  (value) => {
    const receipt = calculator();
    hours(value);
    expect(screen.getByRole('spinbutton')).toBeInvalid();
    expect(receipt.queryByText(/\$/)).not.toBeInTheDocument();
    expect(screen.queryByRole('table', { name: /Full payment/ })).toBeNull();
    expect(
      screen.queryByRole('region', { name: 'Cost history' }),
    ).not.toBeInTheDocument();
  },
);

test('unknown fees still allow tuition, not a total; absent rates are not zero', () => {
  expect(estimateCost(1234, null, 3)).toEqual({
    tuition: 3702,
    fee: null,
    total: null,
  });
  expect(estimateCost(null, terms[0].fee, 3)).toBeNull();
  expect(
    estimateCost(1234, { threshold: 2, below: 400, atOrAbove: 400 }, 5),
  ).toEqual({ tuition: 6170, fee: 400, total: 6570 });
});

test.each([
  ['2031-08-25T16:14:00Z', '203108'],
  ['2031-08-25T16:16:00Z', '203202'],
  ['2031-12-27T00:00:00Z', '203202'],
  ['2032-01-01T02:00:00Z', '203202'],
  ['2032-01-20T20:59:00Z', '203202'],
  ['2032-01-20T21:01:00Z', '203205'],
  ['2032-08-01T03:59:00Z', '203205'],
  ['2032-08-01T04:00:00Z', undefined],
])('chooses an unexpired term at %s in Georgia time', (instant, expected) => {
  expect(defaultTerm(terms, new Date(instant))).toBe(expected);
});
