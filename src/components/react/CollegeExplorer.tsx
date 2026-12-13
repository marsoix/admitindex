import { useDeferredValue, useEffect, useId, useMemo, useState } from 'react';
import type { CollegeIndexItem } from '../../lib/types';
import { loadCollegeIndex } from '../../lib/client-data';
import { STATE_NAMES } from '../../lib/states';
import {
  collegePath,
  formatCurrency,
  formatNumber,
  formatPercent,
  formatScoreRange,
  normalizeSearch,
  selectivityLabel,
} from '../../lib/format';
import { EmptyState } from './ui';

const PAGE_SIZE = 24;

export default function CollegeExplorer({ defaultState = '' }: { defaultState?: string }) {
  const uid = useId().replace(/:/g, '');
  const [colleges, setColleges] = useState<CollegeIndexItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [stateFilter, setStateFilter] = useState(defaultState);
  const [selectivity, setSelectivity] = useState('');
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    let alive = true;
    setError(null);
    loadCollegeIndex()
      .then((data) => {
        if (alive) setColleges(data);
      })
      .catch(() => {
        if (alive) setError('The college directory could not be loaded.');
      });
    return () => {
      alive = false;
    };
  }, [retryKey]);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [deferredQuery, stateFilter, selectivity]);

  const stateOptions = useMemo(
    () =>
      Object.entries(STATE_NAMES)
        .map(([code, name]) => ({ code, name }))
        .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })),
    [],
  );

  const filtered = useMemo(() => {
    if (!colleges) return [];
    const q = normalizeSearch(deferredQuery);
    return colleges
      .filter((college) => {
        if (stateFilter && college.state !== stateFilter) return false;
        if (selectivity === 'most' && !(college.acceptanceRate !== null && college.acceptanceRate < 20)) return false;
        if (selectivity === 'selective' && !(college.acceptanceRate !== null && college.acceptanceRate >= 20 && college.acceptanceRate < 50)) return false;
        if (selectivity === 'accessible' && !(college.acceptanceRate !== null && college.acceptanceRate >= 50)) return false;
        if (!q) return true;
        return normalizeSearch(`${college.name} ${college.city ?? ''} ${college.stateName}`).includes(q);
      })
      .sort((a, b) => {
        const arA = a.acceptanceRate ?? 101;
        const arB = b.acceptanceRate ?? 101;
        if (arA !== arB) return arA - arB;
        return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
      });
  }, [colleges, deferredQuery, stateFilter, selectivity]);

  const visibleItems = filtered.slice(0, visible);
  const hasFilters = Boolean(query.trim() || stateFilter || selectivity);

  function clearFilters() {
    setQuery('');
    setStateFilter('');
    setSelectivity('');
  }

  return (
    <div>
      <div className="grid gap-3 border-y border-line bg-paper-2/40 px-4 py-4 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr] md:px-5">
        <div className="sm:col-span-2 lg:col-span-1">
          <label className="field-label" htmlFor={`${uid}-search`}>Search the archive</label>
          <div className="relative">
            <svg
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <circle cx="8.5" cy="8.5" r="5.5" />
              <path d="m12.7 12.7 4 4" stroke-linecap="round" />
            </svg>
            <input
              id={`${uid}-search`}
              className="field pl-9"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="College, city, or state"
              autoComplete="off"
            />
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor={`${uid}-state`}>State</label>
          <select
            id={`${uid}-state`}
            className="field"
            value={stateFilter}
            onChange={(event) => setStateFilter(event.target.value)}
          >
            <option value="">All states</option>
            {stateOptions.map((state) => (
              <option key={state.code} value={state.code}>{state.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="field-label" htmlFor={`${uid}-selectivity`}>Selectivity</label>
          <select
            id={`${uid}-selectivity`}
            className="field"
            value={selectivity}
            onChange={(event) => setSelectivity(event.target.value)}
          >
            <option value="">All selectivity levels</option>
            <option value="most">Most Selective · under 20%</option>
            <option value="selective">Selective · 20–49%</option>
            <option value="accessible">Accessible · 50%+</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
        <p className="text-[0.7rem] text-ink-3" aria-live="polite">
          {colleges ? (
            <>
              Showing <span className="tabular font-semibold text-ink-2">{formatNumber(visibleItems.length)}</span> of{' '}
              <span className="tabular font-semibold text-ink-2">{formatNumber(filtered.length)}</span> colleges
              {stateFilter ? ` in ${STATE_NAMES[stateFilter]}` : ''}
            </>
          ) : (
            'Loading the federal archive…'
          )}
        </p>
        <div className="flex items-center gap-3">
          {hasFilters && (
            <button type="button" className="text-[0.7rem] font-semibold text-forest underline decoration-forest/40 underline-offset-2" onClick={clearFilters}>
              Clear filters
            </button>
          )}
          <a href="/colleges/" className="text-[0.7rem] font-semibold text-forest underline decoration-forest/40 underline-offset-2">
            Full A–Z directory →
          </a>
        </div>
      </div>

      {error && (
        <div className="border border-target/40 bg-target-soft px-4 py-3 text-sm text-target">
          <p>{error}</p>
          <button type="button" className="mt-2 font-semibold underline" onClick={() => setRetryKey((key) => key + 1)}>
            Try again
          </button>
        </div>
      )}

      {!colleges && !error && (
        <div className="divide-y divide-line border-y border-line">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="grid gap-4 py-4 sm:grid-cols-[2fr_1fr_1fr]">
              <div className="shimmer h-4 w-2/3 rounded-sm" />
              <div className="shimmer h-4 w-1/2 rounded-sm" />
              <div className="shimmer h-4 w-1/3 rounded-sm" />
            </div>
          ))}
        </div>
      )}

      {colleges && filtered.length === 0 && (
        <EmptyState
          title="No colleges match those filters"
          copy="Try a different spelling, clear the state filter, or choose a broader selectivity level."
        />
      )}

      {visibleItems.length > 0 && (
        <div className="border-y border-line">
          <div className="hidden grid-cols-[2.2fr_0.8fr_0.8fr_0.9fr_0.8fr] gap-4 border-b border-line-strong px-2 py-2 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-ink-3 md:grid">
            <span>College</span>
            <span>Type</span>
            <span>Acceptance</span>
            <span>SAT middle 50%</span>
            <span className="text-right">Cost</span>
          </div>
          <div className="divide-y divide-line">
            {visibleItems.map((college) => (
              <a
                key={college.slug}
                href={collegePath(college.slug)}
                className="group grid grid-cols-[1.7fr_1fr] gap-1.5 px-2 py-3.5 no-underline transition-colors hover:bg-paper-2/70 sm:grid-cols-[1.7fr_1fr] md:grid-cols-[2.2fr_0.8fr_0.8fr_0.9fr_0.8fr] md:items-center md:gap-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold leading-snug text-ink group-hover:text-forest">{college.name}</p>
                  <p className="mt-0.5 truncate text-[0.68rem] text-ink-3">
                    {college.city ? `${college.city}, ` : ''}{college.state} · {college.stateName}
                  </p>
                </div>
                <p className="hidden text-[0.7rem] capitalize text-ink-2 md:block">{college.type}</p>
                <p className="text-[0.7rem] text-ink-2">
                  <span className="md:hidden">Acceptance </span>
                  <span className="tabular font-semibold text-ink">{formatPercent(college.acceptanceRate)}</span>
                  <span className="ml-1 text-ink-3">· {selectivityLabel(college.acceptanceRate)}</span>
                </p>
                <p className="text-[0.7rem] text-ink-2">
                  <span className="md:hidden">SAT </span>
                  <span className="tabular">{formatScoreRange(college.sat25, college.sat75, 'Not reported')}</span>
                </p>
                <p className="hidden text-right text-[0.7rem] text-ink-2 md:block">
                  <span className="tabular">{formatCurrency(college.costOfAttendance)}</span>
                </p>
              </a>
            ))}
          </div>
        </div>
      )}

      {visible < filtered.length && (
        <div className="mt-4 text-center">
          <button type="button" className="btn-ghost" onClick={() => setVisible((count) => count + PAGE_SIZE)}>
            Show {formatNumber(Math.min(PAGE_SIZE, filtered.length - visible))} more colleges
          </button>
        </div>
      )}
    </div>
  );
}
