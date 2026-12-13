import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type {
  ChanceApiResponse,
  ChanceBand,
  CollegeIndexItem,
  ScoreRangeResponse,
  StudentProfile,
} from '../../lib/types';
import { classifyChance, estimateAll, estimateChance, profileDescriptor } from '../../lib/chance';
import { fetchChances, fetchScoreRange } from '../../lib/api';
import { loadCollegeIndex, whenIdle } from '../../lib/client-data';
import { STATE_NAMES, statePath } from '../../lib/states';
import {
  collegePath,
  cx,
  formatNumber,
  formatPercent,
  normalizeSearch,
  selectivityLabel,
} from '../../lib/format';
import { BandBadge, ChanceBar, ChanceNumber, EmptyState, FieldHint, SourceBadge } from './ui';

type ScoredCollege = CollegeIndexItem & {
  chance: number;
  band: ChanceBand;
  academicIndex: number;
};

type FocusedResult = {
  college: CollegeIndexItem;
  chance: number;
  band: ChanceBand;
  source: 'live' | 'local';
  api: ChanceApiResponse | null;
};

type CalculatorResult = {
  profile: StudentProfile;
  state: string;
  items: ScoredCollege[];
  counts: Record<ChanceBand, number>;
  apiStatus: 'live' | 'local';
  apiSummary: ScoreRangeResponse | null;
  focused: FocusedResult | null;
  note: string | null;
};

const BAND_GROUPS: Array<{
  band: ChanceBand;
  label: string;
  range: string;
  description: string;
}> = [
  {
    band: 'Safety',
    label: 'Safety schools',
    range: '70%+',
    description: 'Your academics sit at or above the admitted profile.',
  },
  {
    band: 'Target',
    label: 'Target schools',
    range: '30–69%',
    description: 'A realistic match: competitive, but within range.',
  },
  {
    band: 'Reach',
    label: 'Reach schools',
    range: 'Below 30%',
    description: 'Selective or ambitious. Worth a considered application.',
  },
];

const DEFAULT_GPA = '3.70';
const DEFAULT_SAT = '1400';
const DEFAULT_AP = '6';

function findBestCollege(colleges: CollegeIndexItem[], query: string): CollegeIndexItem | null {
  const q = normalizeSearch(query);
  if (q.length < 2) return null;
  return (
    colleges.find((college) => normalizeSearch(college.name) === q) ??
    colleges.find((college) => normalizeSearch(college.name).startsWith(q)) ??
    colleges.find((college) => normalizeSearch(college.name).includes(q)) ??
    null
  );
}

function chanceTone(band: ChanceBand): string {
  if (band === 'Safety') return 'text-safety';
  if (band === 'Target') return 'text-target';
  return 'text-reach';
}

export default function Calculator() {
  const uid = useId().replace(/:/g, '');
  const [colleges, setColleges] = useState<CollegeIndexItem[] | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [gpa, setGpa] = useState(DEFAULT_GPA);
  const [sat, setSat] = useState(DEFAULT_SAT);
  const [act, setAct] = useState('');
  const [ap, setAp] = useState(DEFAULT_AP);
  const [stateFilter, setStateFilter] = useState('');
  const [collegeQuery, setCollegeQuery] = useState('');
  const [selectedCollege, setSelectedCollege] = useState<CollegeIndexItem | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CalculatorResult | null>(null);
  const [expanded, setExpanded] = useState<Record<ChanceBand, boolean>>({
    Safety: false,
    Target: false,
    Reach: false,
  });
  const abortRef = useRef<AbortController | null>(null);
  const deferredQuery = useDeferredValue(collegeQuery);

  const stateOptions = useMemo(
    () =>
      Object.entries(STATE_NAMES)
        .map(([code, name]) => ({ code, name }))
        .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })),
    [],
  );

  useEffect(() => {
    let alive = true;
    const cancel = whenIdle(() => {
      loadCollegeIndex()
        .then((data) => {
          if (!alive) return;
          setColleges(data);
          setDataError(null);
        })
        .catch(() => {
          if (!alive) return;
          setDataError('The local college archive could not be loaded.');
        });
    });
    return () => {
      alive = false;
      cancel();
    };
  }, []);

  const suggestions = useMemo(() => {
    if (!colleges || selectedCollege || deferredQuery.trim().length < 2) return [];
    const q = normalizeSearch(deferredQuery);
    return colleges
      .filter((college) => {
        const haystack = `${college.name} ${college.city ?? ''} ${college.stateName}`;
        return normalizeSearch(haystack).includes(q);
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))
      .slice(0, 7);
  }, [colleges, deferredQuery, selectedCollege]);

  const profilePreview = useMemo(() => {
    const gpaNum = Number(gpa);
    const satNum = sat.trim() ? Number(sat) : null;
    const actNum = act.trim() ? Number(act) : null;
    return {
      gpaText: Number.isFinite(gpaNum) ? gpaNum.toFixed(2) : '—',
      testText: satNum !== null ? `${formatNumber(satNum)} SAT` : actNum !== null ? `${actNum} ACT` : 'Test-optional',
      apText: ap.trim() || '0',
    };
  }, [gpa, sat, act, ap]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const gpaNum = Number(gpa);
    if (!gpa.trim() || !Number.isFinite(gpaNum) || gpaNum < 0 || gpaNum > 4) {
      setError('Enter an unweighted GPA between 0.00 and 4.00.');
      return;
    }

    const satNum = sat.trim() ? Number(sat) : null;
    if (satNum !== null && (!Number.isInteger(satNum) || satNum < 400 || satNum > 1600)) {
      setError('SAT must be a whole number between 400 and 1600, or left blank.');
      return;
    }

    const actNum = act.trim() ? Number(act) : null;
    if (actNum !== null && (!Number.isInteger(actNum) || actNum < 1 || actNum > 36)) {
      setError('ACT must be a whole number between 1 and 36, or left blank.');
      return;
    }

    const apNum = ap.trim() ? Number(ap) : 0;
    if (!Number.isInteger(apNum) || apNum < 0 || apNum > 15) {
      setError('AP courses must be a whole number between 0 and 15.');
      return;
    }

    const profile: StudentProfile = {
      gpa: gpaNum,
      sat: satNum,
      act: actNum,
      ap: apNum,
    };

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setExpanded({ Safety: false, Target: false, Reach: false });

    try {
      const localPromise = loadCollegeIndex();
      const scoreRangePromise = fetchScoreRange(profile, stateFilter || null, controller.signal)
        .then((data) => ({ ok: true as const, data }))
        .catch(() => ({ ok: false as const, data: null }));
      const chancesPromise = selectedCollege
        ? fetchChances(selectedCollege.name, profile, controller.signal)
            .then((data) => ({ ok: true as const, data }))
            .catch(() => ({ ok: false as const, data: null }))
        : Promise.resolve({ ok: false as const, data: null });

      const [localData, scoreRange, chances] = await Promise.all([
        localPromise,
        scoreRangePromise,
        chancesPromise,
      ]);

      if (controller.signal.aborted) return;
      setColleges(localData);

      const pool = stateFilter ? localData.filter((college) => college.state === stateFilter) : localData;
      const items = estimateAll(profile, pool);
      const counts: Record<ChanceBand, number> = { Safety: 0, Target: 0, Reach: 0 };
      for (const item of items) counts[item.band] += 1;

      let focused: FocusedResult | null = null;
      let note: string | null = null;
      const targetCollege = selectedCollege ?? findBestCollege(localData, collegeQuery);

      if (targetCollege) {
        const localEstimate = estimateChance(profile, targetCollege);
        if (chances.ok && chances.data) {
          const chance = Math.round(chances.data.estimate.chancePercent);
          focused = {
            college: targetCollege,
            chance,
            band: classifyChance(chance),
            source: 'live',
            api: chances.data,
          };
        } else {
          focused = {
            college: targetCollege,
            chance: localEstimate.chance,
            band: localEstimate.band,
            source: 'local',
            api: null,
          };
        }
        if (!selectedCollege) {
          setSelectedCollege(targetCollege);
          setCollegeQuery(targetCollege.name);
        }
      } else if (collegeQuery.trim().length >= 2) {
        note = `No college matched “${collegeQuery.trim()}”. Pick a suggestion to get a single-college estimate.`;
      }

      setResult({
        profile,
        state: stateFilter,
        items,
        counts,
        apiStatus: scoreRange.ok ? 'live' : 'local',
        apiSummary: scoreRange.ok ? scoreRange.data : null,
        focused,
        note,
      });
    } catch {
      if (!controller.signal.aborted) {
        setError('The local college archive could not be loaded. Check your connection and try again.');
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function resetCalculator() {
    abortRef.current?.abort();
    setGpa(DEFAULT_GPA);
    setSat(DEFAULT_SAT);
    setAct('');
    setAp(DEFAULT_AP);
    setStateFilter('');
    setCollegeQuery('');
    setSelectedCollege(null);
    setResult(null);
    setError(null);
    setLoading(false);
  }

  function pickCollege(college: CollegeIndexItem) {
    setSelectedCollege(college);
    setCollegeQuery(college.name);
    setShowSuggestions(false);
  }

  function clearCollege() {
    setSelectedCollege(null);
    setCollegeQuery('');
    setShowSuggestions(false);
  }

  const grouped = useMemo(() => {
    if (!result) return null;
    return BAND_GROUPS.map((group) => ({
      ...group,
      items: result.items.filter((item) => item.band === group.band).sort((a, b) => b.chance - a.chance),
    }));
  }, [result]);

  const resultStateLabel = result?.state ? STATE_NAMES[result.state] ?? result.state : 'All states';

  return (
    <div>
      <form onSubmit={handleSubmit} noValidate className="card overflow-hidden">
        <div className="border-b border-line bg-paper-2/70 px-5 py-4 md:px-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <p className="eyebrow">Admissions Chance & College List Calculator</p>
              <p className="mt-1 text-xs text-ink-2">
                Enter your academic profile to estimate admission odds across the archive.
              </p>
            </div>
            <p className="text-[0.65rem] uppercase tracking-[0.12em] text-ink-3">
              {colleges ? `${formatNumber(colleges.length)} colleges loaded` : 'Archive loads on demand'}
            </p>
          </div>
        </div>

        <div className="p-5 md:p-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="field-label" htmlFor={`${uid}-gpa`}>Unweighted GPA</label>
              <input
                id={`${uid}-gpa`}
                className="field"
                type="number"
                inputMode="decimal"
                min={0}
                max={4}
                step={0.01}
                value={gpa}
                onChange={(event) => setGpa(event.target.value)}
                placeholder="3.70"
                autoComplete="off"
                required
              />
              <FieldHint>4.0 scale</FieldHint>
            </div>

            <div>
              <label className="field-label" htmlFor={`${uid}-sat`}>SAT total</label>
              <input
                id={`${uid}-sat`}
                className="field"
                type="number"
                inputMode="numeric"
                min={400}
                max={1600}
                step={1}
                value={sat}
                onChange={(event) => setSat(event.target.value)}
                placeholder="1400"
                autoComplete="off"
              />
              <FieldHint>400–1600 · optional</FieldHint>
            </div>

            <div>
              <label className="field-label" htmlFor={`${uid}-act`}>ACT composite</label>
              <input
                id={`${uid}-act`}
                className="field"
                type="number"
                inputMode="numeric"
                min={1}
                max={36}
                step={1}
                value={act}
                onChange={(event) => setAct(event.target.value)}
                placeholder="—"
                autoComplete="off"
              />
              <FieldHint>1–36 · optional</FieldHint>
            </div>

            <div>
              <label className="field-label" htmlFor={`${uid}-ap`}>AP / IB courses</label>
              <input
                id={`${uid}-ap`}
                className="field"
                type="number"
                inputMode="numeric"
                min={0}
                max={15}
                step={1}
                value={ap}
                onChange={(event) => setAp(event.target.value)}
                placeholder="6"
                autoComplete="off"
              />
              <FieldHint>0–15 completed or in progress</FieldHint>
            </div>
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <div>
              <label className="field-label" htmlFor={`${uid}-state`}>Filter by state</label>
              <select
                id={`${uid}-state`}
                className="field"
                value={stateFilter}
                onChange={(event) => setStateFilter(event.target.value)}
              >
                <option value="">All states & territories</option>
                {stateOptions.map((state) => (
                  <option key={state.code} value={state.code}>
                    {state.name}
                  </option>
                ))}
              </select>
              <FieldHint>Optional. Narrows the college list and live API query.</FieldHint>
            </div>

            <div className="relative">
              <label className="field-label" htmlFor={`${uid}-college`}>Estimate one specific college</label>
              <div className="relative">
                <input
                  id={`${uid}-college`}
                  className="field pr-9"
                  type="text"
                  value={collegeQuery}
                  onChange={(event) => {
                    setCollegeQuery(event.target.value);
                    setSelectedCollege(null);
                    setShowSuggestions(true);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') setShowSuggestions(false);
                  }}
                  placeholder="Start typing, e.g. University of Michigan"
                  autoComplete="off"
                  aria-autocomplete="list"
                  aria-expanded={showSuggestions && suggestions.length > 0}
                  aria-controls={`${uid}-suggestions`}
                />
                {collegeQuery && (
                  <button
                    type="button"
                    onClick={clearCollege}
                    className="absolute right-2 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-3 hover:bg-paper-3 hover:text-ink"
                    aria-label="Clear college selection"
                  >
                    <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
                      <path d="m4 4 8 8M12 4l-8 8" stroke-linecap="round" />
                    </svg>
                  </button>
                )}
              </div>
              <FieldHint>Optional. Uses the live single-college API, then falls back locally.</FieldHint>

              {showSuggestions && suggestions.length > 0 && (
                <div
                  id={`${uid}-suggestions`}
                  className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-sm border border-line-strong bg-paper shadow-lg"
                  role="listbox"
                  aria-label="College suggestions"
                >
                  {suggestions.map((college) => (
                    <button
                      key={college.slug}
                      type="button"
                      role="option"
                      aria-selected={false}
                      className="flex w-full items-center justify-between gap-3 border-b border-line px-3 py-2.5 text-left last:border-b-0 hover:bg-forest-soft"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pickCollege(college)}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{college.name}</span>
                        <span className="block text-[0.68rem] text-ink-3">
                          {college.city ? `${college.city}, ` : ''}{college.state} · {selectivityLabel(college.acceptanceRate)}
                        </span>
                      </span>
                      <span className="tabular shrink-0 text-[0.7rem] text-ink-3">{formatPercent(college.acceptanceRate)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-col justify-between gap-4 border-t border-line pt-5 sm:flex-row sm:items-center">
            <div className="text-[0.7rem] leading-relaxed text-ink-3">
              <span className="font-medium text-ink-2">Profile:</span> {profilePreview.gpaText} GPA · {profilePreview.testText} · {profilePreview.apText} AP
              {selectedCollege && (
                <span className="block text-forest">Focused on {selectedCollege.name}</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn-ghost" onClick={resetCalculator} disabled={loading}>
                Reset
              </button>
              <button type="submit" className="btn-primary min-w-40" disabled={loading}>
                {loading ? (
                  <>
                    <span className="size-3.5 animate-spin rounded-full border border-current border-t-transparent" aria-hidden="true" />
                    Calculating…
                  </>
                ) : (
                  <>
                    Calculate chances
                    <svg className="size-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
                      <path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                  </>
                )}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-4 border-l-2 border-reach bg-reach-soft px-3 py-2 text-sm text-reach">
              {error}
            </p>
          )}
          {dataError && !error && (
            <p role="alert" className="mt-4 border-l-2 border-target bg-target-soft px-3 py-2 text-sm text-target">
              {dataError} You can still calculate if the directory finishes loading.
            </p>
          )}
        </div>
      </form>

      <div aria-live="polite" className="mt-8">
        {!result && !loading && (
          <div className="grid gap-4 border-y border-line py-6 text-sm text-ink-2 sm:grid-cols-3">
            <div>
              <p className="eyebrow">01 · Your profile</p>
              <p className="mt-2 leading-relaxed">GPA, test scores, AP rigor, and an optional state filter.</p>
            </div>
            <div>
              <p className="eyebrow">02 · The archive</p>
              <p className="mt-2 leading-relaxed">Each college is compared with its federal admission profile.</p>
            </div>
            <div>
              <p className="eyebrow">03 · A balanced list</p>
              <p className="mt-2 leading-relaxed">Results are grouped into Safety, Target, and Reach bands.</p>
            </div>
          </div>
        )}

        {loading && !result && (
          <div className="space-y-3 border-y border-line py-8">
            <div className="shimmer h-4 w-48 rounded-sm" />
            <div className="shimmer h-20 w-full rounded-sm" />
            <div className="shimmer h-20 w-full rounded-sm" />
          </div>
        )}

        {result && grouped && (
          <div className="animate-rise">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="eyebrow">Your estimate</p>
                <h3 className="h2-editorial mt-2">A balanced list from {formatNumber(result.items.length)} colleges</h3>
                <p className="mt-2 text-sm text-ink-2">
                  {profileDescriptor(result.profile)} · {resultStateLabel}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SourceBadge
                  source={result.apiStatus}
                  label={result.apiStatus === 'live' ? 'Live API verified' : 'Local fallback'}
                  title={
                    result.apiStatus === 'live'
                      ? 'The live score-range endpoint responded; per-college chances are estimated locally.'
                      : 'The live API was unavailable; all chances were computed locally from the archive.'
                  }
                />
                <span className="text-[0.68rem] text-ink-3">Estimates, not predictions</span>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 divide-x divide-line border-y border-line py-5">
              {BAND_GROUPS.map((group) => (
                <div key={group.band} className="px-3 first:pl-0 last:pr-0 sm:px-5">
                  <p className="eyebrow">{group.label.replace(' schools', '')}</p>
                  <p className={cx('stat-number mt-1 text-3xl leading-none md:text-4xl', chanceTone(group.band))}>
                    {formatNumber(result.counts[group.band])}
                  </p>
                  <p className="mt-1 text-[0.66rem] uppercase tracking-[0.1em] text-ink-3">{group.range}</p>
                </div>
              ))}
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div
                className={cx(
                  'rounded-sm border p-4',
                  result.apiStatus === 'live'
                    ? 'border-forest/30 bg-forest-soft/50'
                    : 'border-target/30 bg-target-soft/60',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="eyebrow">{result.apiStatus === 'live' ? 'Live API check' : 'Local fallback active'}</p>
                  <SourceBadge source={result.apiStatus} />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">
                  {result.apiStatus === 'live' && result.apiSummary
                    ? result.apiSummary.summary
                    : 'The live score-range service did not respond. Probabilities were calculated in your browser from the static federal archive.'}
                </p>
                {result.apiStatus === 'live' && result.apiSummary?.page && (
                  <a
                    className="mt-2 inline-block text-[0.7rem] font-semibold text-forest underline decoration-forest/40 underline-offset-2 hover:decoration-forest"
                    href={result.apiSummary.page}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View the live CollegeCalcAI result ↗
                  </a>
                )}
              </div>

              <div className="rounded-sm border border-line bg-paper-2/50 p-4">
                <p className="eyebrow">How to read this</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">
                  Safety is 70% or higher, Target is 30–69%, and Reach is below 30%. A higher chance is not a guarantee;
                  holistic review, essays, and context still matter.
                </p>
                <p className="mt-2 text-[0.68rem] text-ink-3">
                  Data: IPEDS / College Scorecard · Model: local academic-fit estimate.
                </p>
              </div>
            </div>

            {result.focused && (
              <div className="mt-5 rounded-sm border border-forest/30 bg-forest-soft/40 p-5 md:p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <p className="eyebrow">Focused estimate</p>
                    <a
                      href={collegePath(result.focused.college.slug)}
                      className="h3-editorial mt-2 inline-block text-ink no-underline hover:text-forest"
                    >
                      {result.focused.college.name}
                    </a>
                    <p className="mt-1 text-xs text-ink-2">
                      {result.focused.college.city ? `${result.focused.college.city}, ` : ''}
                      {result.focused.college.stateName} · Acceptance {formatPercent(result.focused.college.acceptanceRate)}
                    </p>
                  </div>
                  <SourceBadge
                    source={result.focused.source}
                    label={result.focused.source === 'live' ? 'Live single-college API' : 'Local estimate'}
                  />
                </div>
                <div className="mt-4 flex items-center gap-4">
                  <ChanceNumber chance={result.focused.chance} band={result.focused.band} className="text-4xl" />
                  <div className="min-w-0 flex-1">
                    <ChanceBar chance={result.focused.chance} band={result.focused.band} size="lg" />
                    <div className="mt-2 flex items-center gap-2">
                      <BandBadge band={result.focused.band} />
                      <span className="text-[0.68rem] text-ink-3">Admission chance</span>
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-2">
                  {result.focused.api?.estimate.verdictMeaning ??
                    'Calculated locally from this college’s acceptance rate, test range, and GPA profile.'}
                </p>
                {result.focused.api?.fullCalculator && (
                  <a
                    className="mt-2 inline-block text-[0.7rem] font-semibold text-forest underline decoration-forest/40 underline-offset-2 hover:decoration-forest"
                    href={result.focused.api.fullCalculator}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open this estimate on CollegeCalcAI ↗
                  </a>
                )}
                {result.focused.source === 'local' && (
                  <p className="mt-2 text-[0.68rem] text-ink-3">
                    Live single-college API unavailable — the local model supplied this estimate.
                  </p>
                )}
              </div>
            )}

            {result.note && (
              <p className="mt-4 border-l-2 border-target bg-target-soft px-3 py-2 text-sm text-target">{result.note}</p>
            )}

            <div className="mt-8 grid gap-8 lg:grid-cols-3 lg:gap-6">
              {grouped.map((group) => {
                const visibleItems = expanded[group.band] ? group.items.slice(0, 18) : group.items.slice(0, 6);
                const canExpand = group.items.length > 6 && (!expanded[group.band] || group.items.length > 18);
                return (
                  <section key={group.band} aria-labelledby={`${uid}-${group.band}`}>
                    <div className="flex items-baseline justify-between gap-3 border-b border-line-strong pb-2">
                      <h4 id={`${uid}-${group.band}`} className="font-serif text-xl font-medium text-ink">
                        {group.label}
                      </h4>
                      <span className={cx('tabular text-sm font-semibold', chanceTone(group.band))}>
                        {formatNumber(group.items.length)}
                      </span>
                    </div>
                    <p className="mt-2 text-[0.7rem] leading-snug text-ink-3">{group.description}</p>

                    {visibleItems.length === 0 ? (
                      <p className="mt-4 border-t border-line py-4 text-sm text-ink-3">
                        No {group.band.toLowerCase()} matches for this state filter.
                      </p>
                    ) : (
                      <div className="mt-2 divide-y divide-line">
                        {visibleItems.map((item) => (
                          <a
                            key={item.slug}
                            href={collegePath(item.slug)}
                            className="group block py-3.5 no-underline"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold leading-snug text-ink group-hover:text-forest">
                                  {item.name}
                                </p>
                                <p className="mt-0.5 truncate text-[0.68rem] text-ink-3">
                                  {item.city ? `${item.city}, ` : ''}{item.state} · {formatPercent(item.acceptanceRate)} admit
                                </p>
                              </div>
                              <span className={cx('tabular shrink-0 text-sm font-semibold', chanceTone(group.band))}>
                                {item.chance}%
                              </span>
                            </div>
                            <div className="mt-2">
                              <ChanceBar chance={item.chance} band={group.band} size="sm" label={`${item.name}: ${item.chance}% estimated chance`} />
                            </div>
                          </a>
                        ))}
                      </div>
                    )}

                    {canExpand && (
                      <button
                        type="button"
                        className="mt-3 text-[0.7rem] font-semibold text-forest underline decoration-forest/40 underline-offset-2 hover:decoration-forest"
                        onClick={() =>
                          setExpanded((current) => ({ ...current, [group.band]: !current[group.band] }))
                        }
                      >
                        {expanded[group.band]
                          ? `Show fewer ${group.band.toLowerCase()} schools`
                          : `Show 12 more ${group.band.toLowerCase()} schools`}
                      </button>
                    )}
                    {group.items.length > 18 && (
                      <a
                        href={result.state ? statePath(result.state) : '/colleges/'}
                        className="mt-3 block text-[0.7rem] font-semibold text-forest underline decoration-forest/40 underline-offset-2 hover:decoration-forest"
                      >
                        Browse all {formatNumber(group.items.length)} in {result.state ? STATE_NAMES[result.state] ?? result.state : 'the directory'} →
                      </a>
                    )}
                  </section>
                );
              })}
            </div>

            <p className="mt-8 border-t border-line pt-4 text-[0.68rem] leading-relaxed text-ink-3">
              Chance percentages are estimates from a deterministic academic-fit model, not predictions or admissions
              decisions. Federal admissions data may lag the current cycle. Always confirm requirements with each college.
            </p>
          </div>
        )}

        {result && result.items.length === 0 && (
          <EmptyState
            title="No colleges in this filter"
            copy="Try clearing the state filter or broadening your profile. The archive includes every state and territory in the federal dataset."
          />
        )}
      </div>
    </div>
  );
}
