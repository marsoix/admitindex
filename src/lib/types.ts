export type SchoolType = 'public' | 'private';

export interface CollegeRecord {
  slug: string;
  name: string;
  city: string | null;
  state: string;
  stateName: string;
  type: SchoolType;
  acceptanceRate: number | null;
  sat25: number | null;
  sat75: number | null;
  satSource: 'federal' | 'model' | 'none';
  act25: number | null;
  act75: number | null;
  actSource: 'federal' | 'none';
  gpaLow: number | null;
  gpaMid: number | null;
  gpaHigh: number | null;
  gpaProfile: number[];
  testPolicy: string | null;
  applied: number | null;
  admitted: number | null;
  enrolled: number | null;
  yieldPercent: number | null;
  undergrads: number | null;
  costOfAttendance: number | null;
  netPriceAfterAid: number | null;
  graduationRate: number | null;
  medianEarnings: number | null;
  setting: string | null;
  officialSite: string | null;
  dataYear: number | null;
  source: string;
  scorecardUrl: string | null;
  collegeCalcUrl: string | null;
}

export interface CollegeIndexItem {
  slug: string;
  name: string;
  city: string | null;
  state: string;
  stateName: string;
  type: SchoolType;
  acceptanceRate: number | null;
  sat25: number | null;
  sat75: number | null;
  satSource: 'federal' | 'model' | 'none';
  act25: number | null;
  act75: number | null;
  gpaMid: number | null;
  gpaLow: number | null;
  gpaHigh: number | null;
  costOfAttendance: number | null;
  netPriceAfterAid: number | null;
  undergrads: number | null;
  graduationRate: number | null;
  medianEarnings: number | null;
  setting: string | null;
  testPolicy: string | null;
}

export interface StateSummary {
  code: string;
  name: string;
  count: number;
  avgAcceptanceRate: number | null;
  avgSat25: number | null;
  avgSat75: number | null;
}

export interface CollegeMeta {
  generatedAt: string;
  source: string;
  release?: string;
  dataYear?: number;
  sourceTotal?: number;
  apiTotal: number;
  count: number;
  states: StateSummary[];
  fields: string[];
}

export type ChanceBand = 'Safety' | 'Target' | 'Reach';

export interface StudentProfile {
  gpa: number;
  sat: number | null;
  act: number | null;
  ap: number;
}

export interface ChanceEstimate {
  chance: number;
  band: ChanceBand;
  academicIndex: number;
}

export interface ScoreRangeResponse {
  score: string;
  bucketedAt: string;
  state?: string;
  summary: string;
  tiers?: Record<
    string,
    {
      count: number;
      meaning: string | null;
      examples: Array<{
        name: string;
        state: string;
        acceptanceRate: number | null;
        sat75thPercentile: number | null;
        page: string;
      }>;
    }
  >;
  method?: string;
  page?: string;
  attribution?: string;
}

export interface ChanceApiResponse {
  school: {
    name: string;
    state: string;
    type: string;
    acceptanceRate: number | null;
    sat75thPercentile: number | null;
  };
  estimate: {
    chancePercent: number;
    verdict: 'reach' | 'target' | 'likely' | 'safety';
    verdictMeaning: string;
    profileStrength: number | null;
  };
  facts?: Record<string, unknown> | null;
  disclaimer?: string;
  fullCalculator?: string;
  methodology?: string;
  attribution?: string;
}
