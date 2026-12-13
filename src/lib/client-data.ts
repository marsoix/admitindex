import type { CollegeIndexItem } from '../types';

const DATA_URL = `${import.meta.env.BASE_URL}data/colleges-index.json`;

let cache: Promise<CollegeIndexItem[]> | null = null;

export function loadCollegeIndex(): Promise<CollegeIndexItem[]> {
  if (cache) return cache;
  cache = fetch(DATA_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-cache',
  })
    .then(async (response) => {
      if (!response.ok) throw new Error(`Directory request failed (${response.status})`);
      const data = (await response.json()) as CollegeIndexItem[];
      if (!Array.isArray(data) || data.length < 500) throw new Error('Directory data is incomplete');
      return data;
    })
    .catch((error: unknown) => {
      cache = null;
      throw error;
    });
  return cache;
}

export function whenIdle(callback: () => void, timeout = 2500): () => void {
  if (typeof window === 'undefined') return () => {};
  const idle = window.requestIdleCallback;
  if (typeof idle === 'function') {
    const id = idle(callback, { timeout });
    return () => window.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(callback, 400);
  return () => window.clearTimeout(id);
}
