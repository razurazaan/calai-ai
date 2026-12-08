import type { Profile } from './types';

export type StepDay = { steps: number; source?: 'manual' | 'health-connect' | 'healthkit' };

// Rough estimates from step count, scaled by the user's height and weight (same as the website)
export function stepStats(steps: number, profile: Partial<Profile> = {}) {
  const heightCm = profile.heightCm || 170;
  const weightKg = profile.weightKg || 70;
  const km = (steps * heightCm * 0.415) / 100_000; // stride is about 41.5% of height
  const kcal = steps * 0.04 * (weightKg / 70); // about 0.04 kcal per step at 70 kg
  return { km: Math.round(km * 10) / 10, kcal: Math.round(kcal) };
}

export const fmtSteps = (n: number) => Math.round(n).toLocaleString();
