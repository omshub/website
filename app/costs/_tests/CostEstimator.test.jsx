import { MantineProvider } from '@mantine/core';
import { fireEvent, render, screen, within } from '@testing-library/react';
import CostEstimator from '../CostEstimator';
import { estimateCost } from '../pricing';
import { defaultTerm } from '../term';
import { syntheticSchedule } from './syntheticSchedule';

const { terms } = syntheticSchedule;

function calculator() {
  window.history.replaceState(null, '', '/costs?term=203202&lang=es');
  render(
    <MantineProvider>
      <CostEstimator terms={terms} initialTerm='203202' lang='es' />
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
    ).toEqual([tuition, fee, total]);
  },
);

test('adding a course includes the change of tier, not a second fee', () => {
  const receipt = calculator();
  expect(receipt.getByText(/3-credit course/)).toHaveTextContent('$317.39');
  select('Program', 'a');
  select('Residency', 'outOfState');
  expect(receipt.getByText('$640.26')).toBeVisible();
  select('Program', 'cy');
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
