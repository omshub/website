import type { TuitionSchedule } from '@/lib/studentResources';

const spring = {
  term: '203202',
  rates: {
    cs: { inState: 10001, outOfState: 11002, outOfCountry: 12003 },
    a: { inState: 20004, outOfState: 21005, outOfCountry: 22006 },
    cy: { inState: 30007, outOfState: 31008, outOfCountry: 32009 },
  },
  fee: { threshold: 4, below: 1011, atOrAbove: 2747 },
  paymentDeadline: { date: '2032-01-20', time: '16:00' },
};

export const syntheticSchedule: TuitionSchedule = {
  schemaVersion: 1,
  asOf: '2031-12-15',
  terms: [
    {
      ...spring,
      term: '203205',
      rates: { ...spring.rates, cs: { ...spring.rates.cs, inState: 9111 } },
      fee: { threshold: 4, below: 600, atOrAbove: 1900 },
      paymentDeadline: null,
    },
    spring,
    {
      ...spring,
      term: '203108',
      paymentDeadline: { date: '2031-08-25', time: '12:15' },
    },
  ],
};
