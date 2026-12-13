import type { ChanceBand } from './types';

const numberFormatter = new Intl.NumberFormat('en-US');
const compactFormatter = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Not reported';
  return numberFormatter.format(value);
}

export function formatCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return compactFormatter.format(value);
}

export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Not reported';
  return currencyFormatter.format(value);
}

export function formatPercent(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Not reported';
  return `${value.toFixed(digits)}%`;
}

export function formatGpa(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Not reported';
  return value.toFixed(2);
}

export function formatScoreRange(
  low: number | null | undefined,
  high: number | null | undefined,
  fallback = 'Not reported',
): string {
  if (low !== null && low !== undefined && high !== null && high !== undefined) {
    return `${formatNumber(low)}–${formatNumber(high)}`;
  }
  if (high !== null && high !== undefined) return `${formatNumber(high)} (75th)`;
  if (low !== null && low !== undefined) return `${formatNumber(low)} (25th)`;
  return fallback;
}

export function formatGpaRange(
  low: number | null | undefined,
  high: number | null | undefined,
  fallback = 'Not reported',
): string {
  if (low !== null && low !== undefined && high !== null && high !== undefined) {
    return `${low.toFixed(1)}–${high.toFixed(1)}`;
  }
  if (high !== null && high !== undefined) return `${high.toFixed(2)}`;
  return fallback;
}

export function formatRatio(numerator: number | null | undefined, denominator: number | null | undefined): string {
  if (!numerator || !denominator) return 'Not reported';
  return `${((numerator / denominator) * 100).toFixed(1)}%`;
}

export function titleCase(value: string | null | undefined): string {
  if (!value) return 'Not reported';
  return value
    .split(/\s+/)
    .map((part) => (part.length ? part[0].toUpperCase() + part.slice(1) : part))
    .join(' ');
}

export function testPolicyLabel(value: string | null | undefined): string {
  if (!value) return 'Not reported';
  const normalized = value.trim().toLowerCase();
  if (normalized === 'neither required nor recommended') return 'Test-blind / test-optional';
  if (normalized === 'considered but not required') return 'Test-optional';
  if (normalized === 'required') return 'Tests required';
  if (normalized === 'recommended') return 'Tests recommended';
  return titleCase(value);
}

export function selectivityLabel(acceptanceRate: number | null | undefined): 'Most Selective' | 'Selective' | 'Accessible' | 'Not reported' {
  if (acceptanceRate === null || acceptanceRate === undefined || !Number.isFinite(acceptanceRate)) return 'Not reported';
  if (acceptanceRate < 20) return 'Most Selective';
  if (acceptanceRate < 50) return 'Selective';
  return 'Accessible';
}

export function chanceBandFromPercent(chance: number): ChanceBand {
  if (chance >= 70) return 'Safety';
  if (chance >= 30) return 'Target';
  return 'Reach';
}

export function bandTone(band: ChanceBand): { text: string; bg: string; border: string; bar: string } {
  switch (band) {
    case 'Safety':
      return {
        text: 'text-safety',
        bg: 'bg-safety-soft',
        border: 'border-safety',
        bar: 'bg-safety',
      };
    case 'Target':
      return {
        text: 'text-target',
        bg: 'bg-target-soft',
        border: 'border-target',
        bar: 'bg-target',
      };
    default:
      return {
        text: 'text-reach',
        bg: 'bg-reach-soft',
        border: 'border-reach',
        bar: 'bg-reach',
      };
  }
}

export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function collegePath(slug: string): string {
  return `/college/${slug}/`;
}

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`;
}
