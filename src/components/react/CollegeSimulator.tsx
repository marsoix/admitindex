import { useId, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { ChanceApiResponse, ChanceBand, CollegeIndexItem, StudentProfile } from '../../lib/types';
import { classifyChance, collegeMidAct, collegeMidSat, estimateChance } from '../../lib/chance';
import { fetchChances } from '../../lib/api';
import { collegePath, formatPercent, formatScoreRange } from '../../lib/format';
import { BandBadge, ChanceBar, ChanceNumber, FieldHint, SourceBadge } from './ui';

type SimulatorResult = {
  chance: number;
  band: ChanceBand;
  source: 'live' | 'local';
  api: ChanceApiResponse | null;
};

export default function CollegeSimulator({ college }: { college: CollegeIndexItem }) {
  const uid = useId().replace(/:/g, '');
  const prefilled = useMemo(() => {
    const gpa = college.gpaMid !== null ? college.gpaMid.toFixed(2) : '3.50';
    const sat = collegeMidSat(college);
    const act = collegeMidAct(college);
    return {
      gpa,
      sat: sat !== null ? String(sat) : '',
      act: act !== null ? String(act) : '',
      ap: '6',
    };
  }, [college]);

  const [gpa, setGpa] = useState(prefilled.gpa);
  const [sat, setSat] = useState(prefilled.sat);
  const [act, setAct] = useState(prefilled.act);
  const [ap, setAp] = useState(prefilled.ap);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initialProfile = useMemo<StudentProfile>(
    () => ({
      gpa: Number(prefilled.gpa) || 3.5,
      sat: prefilled.sat ? Number(prefilled.sat) : null,
      act: prefilled.act ? Number(prefilled.act) : null,
      ap: Number(prefilled.ap) || 0,
    }),
    [prefilled],
  );

  const [result, setResult] = useState<SimulatorResult>(() => {
    const local = estimateChance(initialProfile, college);
    return { chance: local.chance, band: local.band, source: 'local', api: null };
  });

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

    const profile: StudentProfile = { gpa: gpaNum, sat: satNum, act: actNum, ap: apNum };
    setLoading(true);

    try {
      const response = await fetchChances(college.name, profile);
      const chance = Math.round(response.estimate.chancePercent);
      setResult({ chance, band: classifyChance(chance), source: 'live', api: response });
    } catch {
      const local = estimateChance(profile, college);
      setResult({ chance: local.chance, band: local.band, source: 'local', api: null });
    } finally {
      setLoading(false);
    }
  }

  function resetPrefill() {
    setGpa(prefilled.gpa);
    setSat(prefilled.sat);
    setAct(prefilled.act);
    setAp(prefilled.ap);
    setError(null);
    const local = estimateChance(initialProfile, college);
    setResult({ chance: local.chance, band: local.band, source: 'local', api: null });
  }

  const tone = result.band === 'Safety' ? 'text-safety' : result.band === 'Target' ? 'text-target' : 'text-reach';

  return (
    <section className="card overflow-hidden" aria-labelledby={`${uid}-heading`}>
      <div className="flex flex-col justify-between gap-3 border-b border-line bg-paper-2/70 px-5 py-4 sm:flex-row sm:items-center md:px-6">
        <div>
          <p className="eyebrow">This college’s chance calculator</p>
          <h2 id={`${uid}-heading`} className="mt-1 font-serif text-xl font-medium tracking-[-0.02em] text-ink">
            Try your own GPA and test scores
          </h2>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-[0.65rem] uppercase tracking-[0.12em] text-ink-3">Prefilled with reported midpoints</p>
          <p className="mt-0.5 text-[0.7rem] text-ink-2">
            GPA {college.gpaMid !== null ? college.gpaMid.toFixed(2) : '—'} · SAT {formatScoreRange(college.sat25, college.sat75, '—')}
          </p>
        </div>
      </div>

      <div className="grid gap-0 lg:grid-cols-[1.15fr_0.85fr]">
        <form onSubmit={handleSubmit} noValidate className="border-b border-line p-5 lg:border-b-0 lg:border-r md:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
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
                autoComplete="off"
                required
              />
              <FieldHint>4.0 scale</FieldHint>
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
                autoComplete="off"
              />
              <FieldHint>0–15</FieldHint>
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
                autoComplete="off"
              />
              <FieldHint>1–36 · optional</FieldHint>
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-3 border-l-2 border-reach bg-reach-soft px-3 py-2 text-xs text-reach">
              {error}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? (
                <>
                  <span className="size-3.5 animate-spin rounded-full border border-current border-t-transparent" aria-hidden="true" />
                  Checking…
                </>
              ) : (
                'Estimate my chances'
              )}
            </button>
            <button type="button" className="btn-ghost" onClick={resetPrefill} disabled={loading}>
              Reset to college profile
            </button>
          </div>

          <p className="mt-3 text-[0.68rem] leading-relaxed text-ink-3">
            Uses the live <span className="font-mono text-[0.65rem]">/api/v1/chances</span> endpoint when available. If the
            API is unavailable, the estimate is calculated locally from IPEDS / College Scorecard data.
          </p>
        </form>

        <div className="flex flex-col justify-between p-5 md:p-6">
          <div>
            <div className="flex items-start justify-between gap-3">
              <p className="eyebrow">Estimated chance</p>
              <SourceBadge
                source={result.source}
                label={result.source === 'live' ? 'Live API' : 'Local estimate'}
                title={
                  result.source === 'live'
                    ? 'Returned by the live CollegeCalcAI chances endpoint.'
                    : 'The live API was unavailable; this estimate was calculated locally.'
                }
              />
            </div>
            <div className="mt-4 flex items-end gap-3">
              <ChanceNumber chance={result.chance} band={result.band} className="text-6xl" />
              <div className="pb-1.5">
                <BandBadge band={result.band} />
              </div>
            </div>
            <div className="mt-4">
              <ChanceBar chance={result.chance} band={result.band} size="lg" />
              <div className="mt-1.5 flex justify-between text-[0.62rem] uppercase tracking-[0.1em] text-ink-3">
                <span>Reach</span>
                <span>Target</span>
                <span>Safety</span>
              </div>
            </div>
            <p className={`mt-4 text-sm leading-relaxed ${tone}`}>
              {result.api?.estimate.verdictMeaning ??
                `A ${result.band.toLowerCase()} estimate based on your academic profile and ${college.name}’s reported admission range.`}
            </p>
          </div>

          <div className="mt-5 border-t border-line pt-3 text-[0.68rem] leading-relaxed text-ink-3">
            <p>
              Acceptance rate: <span className="tabular font-semibold text-ink-2">{formatPercent(college.acceptanceRate)}</span>
              {college.testPolicy && <> · Test policy: {college.testPolicy}</>}
            </p>
            <p className="mt-1">
              Estimates are for planning only.{' '}
              <a className="text-forest underline decoration-forest/40 underline-offset-2" href={collegePath(college.slug)}>
                Full admissions profile
              </a>
              {' · '}
              <a className="text-forest underline decoration-forest/40 underline-offset-2" href="/methodology/">
                Methodology
              </a>
            </p>
            {result.api?.fullCalculator && (
              <a
                className="mt-2 inline-block font-semibold text-forest underline decoration-forest/40 underline-offset-2"
                href={result.api.fullCalculator}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open on CollegeCalcAI ↗
              </a>
            )}
            {result.source === 'local' && (
              <p className="mt-2 text-target">Live API unavailable; local model used.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
