import type { ReactNode } from 'react';
import type { ChanceBand } from '../../lib/types';
import { bandTone, cx, formatPercent } from '../../lib/format';

export function BandBadge({ band, subtle = false }: { band: ChanceBand; subtle?: boolean }) {
  const tone = bandTone(band);
  return (
    <span
      className={cx(
        'badge',
        subtle ? 'border-transparent bg-transparent px-0 text-[0.62rem]' : `border-current ${tone.bg}`,
        tone.text,
      )}
    >
      <span className={cx('size-1.5 rounded-full', tone.bar)} aria-hidden="true" />
      {band}
    </span>
  );
}

export type SourceKind = 'live' | 'local';

export function SourceBadge({
  source,
  label,
  title,
}: {
  source: SourceKind;
  label?: string;
  title?: string;
}) {
  const live = source === 'live';
  return (
    <span
      className={cx(
        'badge gap-1.5 border-current',
        live ? 'bg-forest-soft text-forest' : 'bg-target-soft text-target',
      )}
      title={title}
    >
      <span className={cx('size-1.5 rounded-full', live ? 'bg-forest' : 'bg-target')} aria-hidden="true" />
      {label ?? (live ? 'Live API' : 'Local model')}
    </span>
  );
}

export function ChanceBar({
  chance,
  band,
  label,
  size = 'md',
}: {
  chance: number;
  band: ChanceBand;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const tone = bandTone(band);
  return (
    <div
      className={cx('bar w-full', size === 'sm' && 'h-1', size === 'lg' && 'h-2')}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={chance}
      aria-label={label ?? `Estimated admission chance ${chance}%`}
    >
      <div className={cx('bar-fill', tone.bar)} style={{ width: `${Math.max(2, Math.min(100, chance))}%` }} />
    </div>
  );
}

export function ChanceNumber({
  chance,
  band,
  className,
}: {
  chance: number;
  band: ChanceBand;
  className?: string;
}) {
  const tone = bandTone(band);
  return (
    <span className={cx('stat-number inline-flex items-baseline gap-0.5', tone.text, className)}>
      {chance}
      <span className="font-sans text-[0.55em] font-semibold tracking-normal">%</span>
    </span>
  );
}

export function StatBlock({
  label,
  value,
  note,
  accent = false,
}: {
  label: string;
  value: ReactNode;
  note?: string;
  accent?: boolean;
}) {
  return (
    <div className="border-l border-line pl-4 first:border-l-0 first:pl-0 sm:pl-5">
      <p className="eyebrow">{label}</p>
      <p className={cx('stat-number mt-1.5 text-3xl leading-none md:text-4xl', accent && 'text-forest')}>{value}</p>
      {note && <p className="mt-1.5 text-[0.68rem] leading-snug text-ink-3">{note}</p>}
    </div>
  );
}

export function FieldHint({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-[0.66rem] leading-snug text-ink-3">{children}</p>;
}

export function EmptyState({ title, copy }: { title: string; copy: string }) {
  return (
    <div className="border border-dashed border-line-strong bg-paper-2/50 px-5 py-8 text-center">
      <p className="font-serif text-xl text-ink">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-2">{copy}</p>
    </div>
  );
}

export function AcceptanceLabel({ rate }: { rate: number | null }) {
  return <span className="tabular text-[0.7rem] text-ink-3">Acceptance {formatPercent(rate)}</span>;
}
