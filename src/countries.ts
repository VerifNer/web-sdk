// The issuing country the person picks on the document screen. Pure: the
// list, the documents read for each country, the search. Names come from the
// browser (Intl.DisplayNames), so nothing here is translated by hand.
//
// What each country offers follows the documents the VerifNer API reads
// (https://docs.verifner.com/concepts/documents): a passport for every ICAO
// state; an identity card only where the API knows how to read it. Change
// both together.

import type { Lang } from './i18n.js';

/** ISO 3166 alpha-2 → the alpha-3 code a passport's MRZ carries (Kosovo: RKS, as ICAO issues it). */
const ALPHA3: Record<string, string> = {
  // Africa
  DZ: 'DZA', AO: 'AGO', BJ: 'BEN', BW: 'BWA', BF: 'BFA', BI: 'BDI', CV: 'CPV', CM: 'CMR', CF: 'CAF', TD: 'TCD', KM: 'COM',
  CG: 'COG', CD: 'COD', CI: 'CIV', DJ: 'DJI', EG: 'EGY', GQ: 'GNQ', ER: 'ERI', SZ: 'SWZ', ET: 'ETH', GA: 'GAB', GM: 'GMB',
  GH: 'GHA', GN: 'GIN', GW: 'GNB', KE: 'KEN', LS: 'LSO', LR: 'LBR', LY: 'LBY', MG: 'MDG', MW: 'MWI', ML: 'MLI', MR: 'MRT',
  MU: 'MUS', MA: 'MAR', MZ: 'MOZ', NA: 'NAM', NE: 'NER', NG: 'NGA', RW: 'RWA', ST: 'STP', SN: 'SEN', SC: 'SYC', SL: 'SLE',
  SO: 'SOM', ZA: 'ZAF', SS: 'SSD', SD: 'SDN', TZ: 'TZA', TG: 'TGO', TN: 'TUN', UG: 'UGA', ZM: 'ZMB', ZW: 'ZWE',
  // Europe
  AL: 'ALB', AD: 'AND', AT: 'AUT', BY: 'BLR', BE: 'BEL', BA: 'BIH', BG: 'BGR', HR: 'HRV', CY: 'CYP', CZ: 'CZE', DK: 'DNK',
  EE: 'EST', FI: 'FIN', FR: 'FRA', DE: 'DEU', GR: 'GRC', HU: 'HUN', IS: 'ISL', IE: 'IRL', IT: 'ITA', XK: 'RKS', LV: 'LVA',
  LI: 'LIE', LT: 'LTU', LU: 'LUX', MT: 'MLT', MD: 'MDA', MC: 'MCO', ME: 'MNE', NL: 'NLD', MK: 'MKD', NO: 'NOR', PL: 'POL',
  PT: 'PRT', RO: 'ROU', RU: 'RUS', SM: 'SMR', RS: 'SRB', SK: 'SVK', SI: 'SVN', ES: 'ESP', SE: 'SWE', CH: 'CHE', UA: 'UKR',
  GB: 'GBR', VA: 'VAT',
  // Asia
  AF: 'AFG', AM: 'ARM', AZ: 'AZE', BH: 'BHR', BD: 'BGD', BT: 'BTN', BN: 'BRN', KH: 'KHM', CN: 'CHN', GE: 'GEO', IN: 'IND',
  ID: 'IDN', IR: 'IRN', IQ: 'IRQ', IL: 'ISR', JP: 'JPN', JO: 'JOR', KZ: 'KAZ', KW: 'KWT', KG: 'KGZ', LA: 'LAO', LB: 'LBN',
  MY: 'MYS', MV: 'MDV', MN: 'MNG', MM: 'MMR', NP: 'NPL', KP: 'PRK', OM: 'OMN', PK: 'PAK', PS: 'PSE', PH: 'PHL', QA: 'QAT',
  SA: 'SAU', SG: 'SGP', KR: 'KOR', LK: 'LKA', SY: 'SYR', TW: 'TWN', TJ: 'TJK', TH: 'THA', TL: 'TLS', TR: 'TUR', TM: 'TKM',
  AE: 'ARE', UZ: 'UZB', VN: 'VNM', YE: 'YEM', HK: 'HKG', MO: 'MAC',
  // Americas
  AG: 'ATG', AR: 'ARG', BS: 'BHS', BB: 'BRB', BZ: 'BLZ', BO: 'BOL', BR: 'BRA', CA: 'CAN', CL: 'CHL', CO: 'COL', CR: 'CRI',
  CU: 'CUB', DM: 'DMA', DO: 'DOM', EC: 'ECU', SV: 'SLV', GD: 'GRD', GT: 'GTM', GY: 'GUY', HT: 'HTI', HN: 'HND', JM: 'JAM',
  MX: 'MEX', NI: 'NIC', PA: 'PAN', PY: 'PRY', PE: 'PER', KN: 'KNA', LC: 'LCA', VC: 'VCT', SR: 'SUR', TT: 'TTO', US: 'USA',
  UY: 'URY', VE: 'VEN',
  // Oceania
  AU: 'AUS', FJ: 'FJI', KI: 'KIR', MH: 'MHL', FM: 'FSM', NR: 'NRU', NZ: 'NZL', PW: 'PLW', PG: 'PNG', WS: 'WSM', SB: 'SLB',
  TO: 'TON', TV: 'TUV', VU: 'VUT',
};

const ALPHA2: Record<string, string> = Object.fromEntries(Object.entries(ALPHA3).map(([a2, a3]) => [a3, a2]));

export interface Country {
  /** Alpha-3, as the document carries it: NER, SEN. */
  code: string;
  /** Alpha-2, for the name and the flag: NE, SN. */
  alpha2: string;
}

/** Every country the picker offers, alpha-3. */
export const COUNTRY_CODES: string[] = Object.values(ALPHA3);

/** Shown first, before the alphabetical list: the countries whose cards are read, and their neighbours. */
export const NEARBY = ['NER', 'MLI', 'BFA', 'SEN', 'CIV', 'GHA', 'CMR', 'NGA', 'BEN', 'TGO', 'TCD'];

/** Which identity card is read for a country, and how the picker describes it. */
export type CardKind = 'aes' | 'ner' | 'ecowas' | 'ghana' | 'cmr';
const CARDS: Record<string, CardKind> = { NER: 'ner', MLI: 'aes', BFA: 'aes', SEN: 'ecowas', CIV: 'ecowas', GHA: 'ghana', CMR: 'cmr' };

/** The card read for this country, or null: then only the passport is offered. */
export function cardOf(code: string): CardKind | null {
  return CARDS[code] ?? null;
}

/**
 * Cards held upright, taller than wide: Cameroon's (2022), whose MRZ runs up
 * the right edge of the back, read from bottom to top.
 */
export function isVerticalCard(code: string): boolean {
  return code === 'CMR';
}

/** The paper CNI (one page, no MRZ) exists only in Niger. */
export function hasPaperCard(code: string): boolean {
  return code === 'NER';
}

/** NER, ner, NE or ne → the country; anything else → null. */
export function countryOf(input: string | null | undefined): Country | null {
  if (!input) return null;
  const c = input.trim().toUpperCase();
  if (c.length === 3 && ALPHA2[c]) return { code: c, alpha2: ALPHA2[c]! };
  if (c.length === 2 && ALPHA3[c]) return { code: ALPHA3[c]!, alpha2: c };
  return null;
}

const names = new Map<Lang, Intl.DisplayNames | null>();
/** The country's name in the flow's language, from the browser; the code when the browser has no names. */
export function countryName(code: string, lang: Lang): string {
  const c = countryOf(code);
  if (!c) return code;
  if (!names.has(lang)) {
    try {
      names.set(lang, new Intl.DisplayNames([lang], { type: 'region' }));
    } catch {
      names.set(lang, null);
    }
  }
  const n = names.get(lang);
  if (!n) return c.code;
  try {
    return n.of(c.alpha2) ?? c.code;
  } catch {
    return c.code;
  }
}

/** Lower case, without accents or apostrophes: « Côte d’Ivoire » → « cote divoire ». */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`\-.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * The countries matching what the person typed: a word of the name starts with
 * it (in either language, so « Allemagne » and « Germany » both find DEU), or
 * it is the code. Sorted by name in the flow's language.
 */
export function searchCountries(codes: string[], query: string, lang: Lang): string[] {
  const q = fold(query);
  const other: Lang = lang === 'fr' ? 'en' : 'fr';
  const byName = (a: string, b: string) => countryName(a, lang).localeCompare(countryName(b, lang), lang);
  if (!q) return [...codes].sort(byName);
  const hit = (name: string) => {
    const f = fold(name);
    return f.startsWith(q) || f.includes(' ' + q);
  };
  return codes
    .filter((code) => {
      const c = countryOf(code)!;
      return hit(countryName(code, lang)) || hit(countryName(code, other)) || q === c.code.toLowerCase() || q === c.alpha2.toLowerCase();
    })
    .sort(byName);
}

/**
 * The countries a flow offers: the `countries` option when given (unknown codes
 * dropped), else all (also when no code given is known); a flow that asks for a card keeps the countries whose
 * card is read.
 */
export function allowedCountries(option: string[] | undefined, cardOnly: boolean): string[] {
  const named = [...new Set((option ?? []).map((c) => countryOf(c)?.code).filter((c): c is string => !!c))];
  // No usable code given: every country, rather than a flow nobody can get through.
  let list = named.length ? named : COUNTRY_CODES;
  if (cardOnly) list = list.filter((c) => cardOf(c) !== null);
  return list.length ? list : ['NER'];
}
