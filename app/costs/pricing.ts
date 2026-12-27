import type { TuitionSchedule } from '@/lib/studentResources';

export type TuitionTerm = TuitionSchedule['terms'][number];
export type Program = keyof TuitionTerm['rates'];
export type Residency = keyof TuitionTerm['rates'][Program];

export function estimateCost(
  rate: number | null,
  tiers: TuitionTerm['fee'] | null,
  credits: number,
) {
  if (rate === null || !Number.isSafeInteger(credits) || credits < 0)
    return null;
  if (credits === 0) return { tuition: 0, fee: 0, total: 0 };

  const tuition = rate * credits;
  if (!Number.isSafeInteger(tuition)) return null;
  if (!tiers) return { tuition, fee: null, total: null };

  const fee = credits < tiers.threshold ? tiers.below : tiers.atOrAbove;
  const total = tuition + fee;
  return Number.isSafeInteger(total) ? { tuition, fee, total } : null;
}
