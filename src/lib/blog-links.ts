// Internal-linking map between the college archive and the blog.
// College pages, state pages and the footer pull from these lists so that
// link equity flows between the highest-exposure pages and the guides.

export const GUIDE_LABELS: Record<string, string> = {
  'what-is-academic-index-calculator': 'Academic index calculator',
  'what-colleges-can-i-get-into-gpa-sat-act-guide': 'What colleges can I get into?',
  'college-gpa-requirements-beyond-acceptance-rate': 'GPA requirements explained',
  'average-act-score-us-universities-illinois': 'Average ACT & SAT scores',
  'northwestern-university-acceptance-rate-guide': 'Northwestern acceptance rate',
  'saint-francis-saint-marys-mercy-neiu-acceptance-rates': 'Saint Francis, Saint Mary’s, Mercy & NEIU',
  'act-sat-college-codes-ut-austin-guide': 'ACT & SAT college codes',
  'how-to-apply-to-colleges-in-ohio': 'Applying to colleges in Ohio',
  'ny-fl-tx-college-admissions-comparison': 'New York, Florida & Texas compared',
};

// Evergreen guides shown on every college and state page when nothing more
// specific applies.
export const DEFAULT_GUIDES = [
  'what-colleges-can-i-get-into-gpa-sat-act-guide',
  'what-is-academic-index-calculator',
  'college-gpa-requirements-beyond-acceptance-rate',
];

// Footer / homepage / directory guides.
export const FEATURED_GUIDES = [
  'what-is-academic-index-calculator',
  'what-colleges-can-i-get-into-gpa-sat-act-guide',
  'college-gpa-requirements-beyond-acceptance-rate',
];

// State code → guides written for (or directly relevant to) that state.
export const STATE_GUIDES: Record<string, string[]> = {
  OH: ['how-to-apply-to-colleges-in-ohio', 'what-colleges-can-i-get-into-gpa-sat-act-guide'],
  TX: ['ny-fl-tx-college-admissions-comparison', 'act-sat-college-codes-ut-austin-guide'],
  NY: ['ny-fl-tx-college-admissions-comparison', 'what-colleges-can-i-get-into-gpa-sat-act-guide'],
  FL: ['ny-fl-tx-college-admissions-comparison', 'what-colleges-can-i-get-into-gpa-sat-act-guide'],
  IL: ['average-act-score-us-universities-illinois', 'northwestern-university-acceptance-rate-guide'],
  IN: ['saint-francis-saint-marys-mercy-neiu-acceptance-rates', 'average-act-score-us-universities-illinois'],
  PA: ['saint-francis-saint-marys-mercy-neiu-acceptance-rates', 'college-gpa-requirements-beyond-acceptance-rate'],
  MA: ['what-colleges-can-i-get-into-gpa-sat-act-guide', 'college-gpa-requirements-beyond-acceptance-rate'],
};

// College slug → guides that mention or directly relate to that college.
export const COLLEGE_GUIDES: Record<string, string[]> = {
  // Colleges covered by an article
  'northwestern-university': ['northwestern-university-acceptance-rate-guide', 'average-act-score-us-universities-illinois'],
  'university-of-illinois-urbana-champaign': ['average-act-score-us-universities-illinois', 'what-colleges-can-i-get-into-gpa-sat-act-guide'],
  'university-of-illinois-chicago': ['average-act-score-us-universities-illinois'],
  'northeastern-illinois-university': ['saint-francis-saint-marys-mercy-neiu-acceptance-rates', 'college-gpa-requirements-beyond-acceptance-rate'],
  'saint-francis-university': ['saint-francis-saint-marys-mercy-neiu-acceptance-rates', 'college-gpa-requirements-beyond-acceptance-rate'],
  'saint-marys-college': ['saint-francis-saint-marys-mercy-neiu-acceptance-rates'],
  'mercy-university': ['saint-francis-saint-marys-mercy-neiu-acceptance-rates', 'ny-fl-tx-college-admissions-comparison'],
  'the-university-of-texas-at-austin': ['act-sat-college-codes-ut-austin-guide', 'ny-fl-tx-college-admissions-comparison'],
  'university-of-chicago': ['northwestern-university-acceptance-rate-guide'],
  'university-of-notre-dame': ['northwestern-university-acceptance-rate-guide', 'saint-francis-saint-marys-mercy-neiu-acceptance-rates'],
  'saint-josephs-university-philadelphia': ['college-gpa-requirements-beyond-acceptance-rate'],
  'university-of-houston-downtown': ['college-gpa-requirements-beyond-acceptance-rate', 'ny-fl-tx-college-admissions-comparison'],
  'liberty-university': ['college-gpa-requirements-beyond-acceptance-rate'],
  'university-of-dallas': ['saint-francis-saint-marys-mercy-neiu-acceptance-rates', 'ny-fl-tx-college-admissions-comparison'],
  'depaul-university': ['saint-francis-saint-marys-mercy-neiu-acceptance-rates', 'average-act-score-us-universities-illinois'],
  'loyola-university-chicago': ['average-act-score-us-universities-illinois', 'saint-francis-saint-marys-mercy-neiu-acceptance-rates'],
  'culinary-institute-of-america': ['college-gpa-requirements-beyond-acceptance-rate', 'what-colleges-can-i-get-into-gpa-sat-act-guide'],
  'belmont-university': ['college-gpa-requirements-beyond-acceptance-rate', 'what-colleges-can-i-get-into-gpa-sat-act-guide'],
  'lewis-and-clark-college': ['what-colleges-can-i-get-into-gpa-sat-act-guide', 'college-gpa-requirements-beyond-acceptance-rate'],
  'clemson-university': ['what-colleges-can-i-get-into-gpa-sat-act-guide', 'ny-fl-tx-college-admissions-comparison'],
  'elon-university': ['what-colleges-can-i-get-into-gpa-sat-act-guide', 'college-gpa-requirements-beyond-acceptance-rate'],
  'the-university-of-alabama': ['what-colleges-can-i-get-into-gpa-sat-act-guide', 'ny-fl-tx-college-admissions-comparison'],
  'university-of-michigan-ann-arbor': ['what-colleges-can-i-get-into-gpa-sat-act-guide', 'northwestern-university-acceptance-rate-guide'],
  'university-of-virginia-main-campus': ['what-colleges-can-i-get-into-gpa-sat-act-guide'],
  'ohio-state-university-main-campus': ['how-to-apply-to-colleges-in-ohio', 'what-colleges-can-i-get-into-gpa-sat-act-guide'],
  'miami-university-oxford': ['how-to-apply-to-colleges-in-ohio'],
  'case-western-reserve-university': ['how-to-apply-to-colleges-in-ohio'],
  'university-of-cincinnati-main-campus': ['how-to-apply-to-colleges-in-ohio'],
  'university-of-dayton': ['how-to-apply-to-colleges-in-ohio'],
  'denison-university': ['how-to-apply-to-colleges-in-ohio', 'what-colleges-can-i-get-into-gpa-sat-act-guide'],
  'kenyon-college': ['how-to-apply-to-colleges-in-ohio'],
  'oberlin-college': ['how-to-apply-to-colleges-in-ohio'],
  'university-of-florida': ['ny-fl-tx-college-admissions-comparison', 'what-colleges-can-i-get-into-gpa-sat-act-guide'],
  'florida-state-university': ['ny-fl-tx-college-admissions-comparison'],
  'new-york-university': ['ny-fl-tx-college-admissions-comparison', 'northwestern-university-acceptance-rate-guide'],
  'texas-a-and-m-university-college-station': ['ny-fl-tx-college-admissions-comparison', 'act-sat-college-codes-ut-austin-guide'],
  'texas-state-university': ['ny-fl-tx-college-admissions-comparison', 'what-colleges-can-i-get-into-gpa-sat-act-guide'],
  'university-of-houston': ['ny-fl-tx-college-admissions-comparison', 'act-sat-college-codes-ut-austin-guide'],
  'the-university-of-texas-at-dallas': ['ny-fl-tx-college-admissions-comparison', 'act-sat-college-codes-ut-austin-guide'],
  'university-of-miami': ['ny-fl-tx-college-admissions-comparison'],
};

export function guidesForCollege(slug: string, stateCode: string, limit = 3): string[] {
  const picks = [
    ...(COLLEGE_GUIDES[slug] ?? []),
    ...(STATE_GUIDES[stateCode] ?? []),
    ...DEFAULT_GUIDES,
  ];
  return [...new Set(picks)].slice(0, limit);
}

export function guidesForState(stateCode: string, limit = 3): string[] {
  const picks = [...(STATE_GUIDES[stateCode] ?? []), ...DEFAULT_GUIDES];
  return [...new Set(picks)].slice(0, limit);
}
