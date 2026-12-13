import type { ChanceApiResponse, ScoreRangeResponse, StudentProfile } from './types';

const API_BASE = 'https://collegecalcai.com';
const DEFAULT_TIMEOUT = 6500;

export class ApiUnavailableError extends Error {
  constructor(message = 'Live admission API is unavailable') {
    super(message);
    this.name = 'ApiUnavailableError';
  }
}

async function getJson<T>(
  path: string,
  params: Record<string, string | number | undefined>,
  signal?: AbortSignal,
  timeout = DEFAULT_TIMEOUT,
): Promise<T> {
  const url = new URL(path, API_BASE);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    url.searchParams.set(key, String(value));
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Request timed out')), timeout);
  const onAbort = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
      mode: 'cors',
      credentials: 'omit',
    });
    if (!response.ok) {
      throw new ApiUnavailableError(`Live API returned HTTP ${response.status}`);
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiUnavailableError) throw error;
    throw new ApiUnavailableError(error instanceof Error ? error.message : 'Network request failed');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

function testParams(profile: StudentProfile): { sat?: number; act?: number } {
  if (profile.sat !== null && Number.isFinite(profile.sat)) return { sat: Math.round(profile.sat) };
  if (profile.act !== null && Number.isFinite(profile.act)) return { act: Math.round(profile.act) };
  return {};
}

export async function fetchScoreRange(
  profile: StudentProfile,
  state: string | null,
  signal?: AbortSignal,
): Promise<ScoreRangeResponse> {
  return getJson<ScoreRangeResponse>('/api/v1/score-range', {
    gpa: profile.gpa,
    ...testParams(profile),
    state: state && state.length === 2 ? state.toUpperCase() : undefined,
  }, signal);
}

export async function fetchChances(
  collegeName: string,
  profile: StudentProfile,
  signal?: AbortSignal,
): Promise<ChanceApiResponse> {
  return getJson<ChanceApiResponse>('/api/v1/chances', {
    school: collegeName,
    gpa: profile.gpa,
    ...testParams(profile),
    ap: profile.ap,
  }, signal);
}
