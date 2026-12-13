import type { ChanceBand, ChanceEstimate, CollegeIndexItem, StudentProfile } from './types';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function actToSat(act: number): number {
  return Math.round(clamp(act * 35.3 + 330, 400, 1600));
}

export function satToAct(sat: number): number {
  return Math.round(clamp((sat - 330) / 35.3, 1, 36));
}

export function collegeMidSat(college: Pick<CollegeIndexItem, 'sat25' | 'sat75'>): number | null {
  if (college.sat25 !== null && college.sat75 !== null) {
    return Math.round((college.sat25 + college.sat75) / 2);
  }
  return college.sat75 ?? college.sat25 ?? null;
}

export function collegeMidAct(college: Pick<CollegeIndexItem, 'act25' | 'act75'>): number | null {
  if (college.act25 !== null && college.act75 !== null) {
    return Math.round((college.act25 + college.act75) / 2);
  }
  return college.act75 ?? college.act25 ?? null;
}

export function classifyChance(chance: number): ChanceBand {
  if (chance >= 70) return 'Safety';
  if (chance >= 30) return 'Target';
  return 'Reach';
}

function inferredSatRange(acceptanceRate: number): { low: number; high: number } {
  const high = Math.round(clamp(1100 + (1 - acceptanceRate / 100) * 500, 1050, 1580));
  return { low: high - 170, high };
}

function satPosition(profile: StudentProfile, college: CollegeIndexItem): number | null {
  let low = college.sat25;
  let high = college.sat75;
  if (low === null || high === null || high <= low) {
    const inferred = inferredSatRange(college.acceptanceRate ?? 50);
    low = low ?? inferred.low;
    high = high ?? inferred.high;
  }

  const values: number[] = [];
  if (profile.sat !== null && Number.isFinite(profile.sat)) values.push(profile.sat);
  if (profile.act !== null && Number.isFinite(profile.act)) values.push(actToSat(profile.act));

  if (!values.length) return null;
  const value = values.reduce((sum, n) => sum + n, 0) / values.length;
  if (high - low < 30) return 0;
  return clamp((value - low) / (high - low), -1.2, 2.1) - 0.5;
}

function gpaPosition(profile: StudentProfile, college: CollegeIndexItem): number | null {
  if (!Number.isFinite(profile.gpa)) return null;
  const mid = college.gpaMid;
  if (mid === null && college.gpaLow === null && college.gpaHigh === null) return null;

  let low = college.gpaLow ?? (mid !== null ? mid - 0.22 : null);
  let high = college.gpaHigh ?? (mid !== null ? mid + 0.18 : null);
  if (low === null || high === null || high <= low) {
    if (mid === null) return null;
    low = mid - 0.25;
    high = mid + 0.25;
  }

  return clamp((profile.gpa - low) / (high - low), -1.2, 1.6) - 0.45;
}

/**
 * A deterministic, client-side admissions estimate. It blends the school's
 * published acceptance rate with the applicant's position inside the school's
 * SAT/ACT and GPA profile, plus a small AP-rigor adjustment. It is deliberately
 * conservative at highly selective colleges.
 */
export function estimateChance(profile: StudentProfile, college: CollegeIndexItem): ChanceEstimate {
  const acceptance = college.acceptanceRate;
  const base = acceptance === null ? 0.5 : clamp(acceptance / 100, 0.01, 0.99);
  const logitBase = Math.log(base / (1 - base));

  const satPos = satPosition(profile, college);
  const gpaPos = gpaPosition(profile, college);
  const apPos = clamp((profile.ap - 6) / 12, -0.5, 1);

  let academic: number;
  if (satPos === null) {
    academic = (gpaPos ?? 0) * 0.85 + apPos * 0.15;
  } else {
    academic = satPos * 0.62 + (gpaPos ?? 0) * 0.62 + apPos * 0.2;
  }
  academic = clamp(academic, -1.8, 1.8);

  const k = 0.8 + (1 - base) * 0.55;
  const chance = 100 / (1 + Math.exp(-(logitBase + k * academic)));
  const rounded = Math.round(clamp(chance, 1, 99));

  return {
    chance: rounded,
    band: classifyChance(rounded),
    academicIndex: Math.round(academic * 100) / 100,
  };
}

export function estimateAll(
  profile: StudentProfile,
  colleges: CollegeIndexItem[],
): Array<CollegeIndexItem & { chance: number; band: ChanceBand; academicIndex: number }> {
  return colleges.map((college) => {
    const estimate = estimateChance(profile, college);
    return { ...college, ...estimate };
  });
}

export function profileDescriptor(profile: StudentProfile): string {
  const parts: string[] = [];
  parts.push(`${profile.gpa.toFixed(2)} GPA`);
  if (profile.sat !== null) parts.push(`${profile.sat} SAT`);
  else if (profile.act !== null) parts.push(`${profile.act} ACT`);
  parts.push(`${profile.ap} AP`);
  return parts.join(' · ');
}
