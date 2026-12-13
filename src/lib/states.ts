import states from '../data/states.json';

export const STATE_NAMES = states as Record<string, string>;

export const STATE_CODES = Object.keys(STATE_NAMES);

export const US_STATES = STATE_CODES.map((code) => ({
  code,
  name: STATE_NAMES[code],
  slug: code.toLowerCase(),
}));

export function stateName(code: string | null | undefined): string {
  if (!code) return 'United States';
  return STATE_NAMES[code.toUpperCase()] ?? code.toUpperCase();
}

export function statePath(code: string): string {
  return `/state/${code.toLowerCase()}/`;
}
