import isoRaw from './isoCountries.json';

export interface CountryEntry {
  code: string; // Uppercase ISO 3166-1 alpha-2 (or '' for none)
  name: string;
  continent: string;
  capital: string;
  /** Non-rectangular flags (e.g. NP Nepal) render transparently without stretched backgrounds */
  aspectRatio: number;
  nonRectangular?: boolean;
}

const SPECIAL_ASPECTS: Record<string, { ratio: number; nonRect?: boolean }> = {
  NP: { ratio: 0.82, nonRect: true },
  CH: { ratio: 1.0 },
  VA: { ratio: 1.0 },
};

export const ALL_COUNTRIES: CountryEntry[] = (
  isoRaw as Array<{ code: string; name: string; continent: string; capital: string }>
).map((c) => {
  const sp = SPECIAL_ASPECTS[c.code];
  return {
    code: c.code,
    name: c.name,
    continent: c.continent || 'Territory',
    capital: c.capital || '',
    aspectRatio: sp?.ratio ?? 4 / 3,
    nonRectangular: sp?.nonRect,
  };
});

export const CONTINENTS = Array.from(new Set(ALL_COUNTRIES.map((c) => c.continent))).sort();

export const COUNTRY_BY_CODE: Record<string, CountryEntry> = Object.fromEntries(
  ALL_COUNTRIES.map((c) => [c.code, c]),
);

export function getCountryFlagUrl(code: string): string {
  if (!code) return '';
  return `/assets/flags/${code.toLowerCase()}.svg`;
}

export function searchCountries(query: string, continent = 'All'): CountryEntry[] {
  const q = query.trim().toLowerCase();
  return ALL_COUNTRIES.filter((c) => {
    if (continent !== 'All' && c.continent !== continent) return false;
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.continent.toLowerCase().includes(q)
    );
  });
}

export function pickRandomCountry(): CountryEntry {
  return ALL_COUNTRIES[Math.floor(Math.random() * ALL_COUNTRIES.length)];
}
