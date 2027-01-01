import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRY_CODES, NEARBY, allowedCountries, cardOf, countryName, countryOf, fold, hasPaperCard, isVerticalCard, searchCountries } from '../src/countries.js';

test('codes: alpha-3 and alpha-2 both name the country, unknown ones nothing', () => {
  assert.deepEqual(countryOf('ner'), { code: 'NER', alpha2: 'NE' });
  assert.deepEqual(countryOf('SN'), { code: 'SEN', alpha2: 'SN' });
  assert.deepEqual(countryOf('XK'), { code: 'RKS', alpha2: 'XK' });
  assert.equal(countryOf('UTO'), null);
  assert.equal(countryOf(''), null);
  assert.equal(countryOf(undefined), null);
});

test('the list: every code once, alpha-3, and the countries nearby are in it', () => {
  assert.equal(new Set(COUNTRY_CODES).size, COUNTRY_CODES.length);
  assert.ok(COUNTRY_CODES.length >= 195);
  for (const c of COUNTRY_CODES) assert.match(c, /^[A-Z]{3}$/);
  for (const c of NEARBY) assert.ok(COUNTRY_CODES.includes(c), c);
});

test('cards: only where the extraction prompt describes one; the paper card is Niger’s', () => {
  assert.equal(cardOf('NER'), 'ner');
  assert.equal(cardOf('MLI'), 'aes');
  assert.equal(cardOf('BFA'), 'aes');
  assert.equal(cardOf('SEN'), 'ecowas');
  assert.equal(cardOf('CIV'), 'ecowas');
  assert.equal(cardOf('GHA'), 'ghana');
  assert.equal(cardOf('CMR'), 'cmr');
  assert.equal(cardOf('NGA'), null);
  assert.equal(cardOf('FRA'), null);
  assert.equal(hasPaperCard('NER'), true);
  assert.equal(hasPaperCard('MLI'), false);
});

test('names come from the browser, in the flow’s language', () => {
  assert.equal(countryName('NER', 'fr'), 'Niger');
  assert.equal(countryName('DEU', 'fr'), 'Allemagne');
  assert.equal(countryName('DEU', 'en'), 'Germany');
  assert.equal(countryName('UTO', 'fr'), 'UTO');
});

test('fold drops accents and apostrophes', () => {
  assert.equal(fold('Côte d’Ivoire'), 'cote d ivoire');
  assert.equal(fold('  Émirats  arabes unis '), 'emirats arabes unis');
});

test('search: a word start in either language, or the code, sorted by name', () => {
  assert.deepEqual(searchCountries(COUNTRY_CODES, 'allem', 'fr'), ['DEU']);
  assert.deepEqual(searchCountries(COUNTRY_CODES, 'germ', 'fr'), ['DEU']);
  assert.ok(searchCountries(COUNTRY_CODES, 'ivoire', 'fr').includes('CIV'));
  assert.ok(searchCountries(COUNTRY_CODES, 'cote', 'fr').includes('CIV'));
  assert.deepEqual(searchCountries(COUNTRY_CODES, 'sen', 'fr'), ['SEN']);
  assert.ok(searchCountries(COUNTRY_CODES, 'ne', 'fr').includes('NER'));
  assert.deepEqual(searchCountries(COUNTRY_CODES, 'zzz', 'fr'), []);
  const all = searchCountries(['SEN', 'NER', 'BEN'], '', 'fr');
  assert.deepEqual(all, ['BEN', 'NER', 'SEN']);
});

test('allowed countries: the option, cleaned; a card flow keeps the countries whose card is read', () => {
  assert.equal(allowedCountries(undefined, false).length, COUNTRY_CODES.length);
  assert.deepEqual(allowedCountries(['sn', 'NER', 'SEN', 'UTO'], false), ['SEN', 'NER']);
  assert.deepEqual(allowedCountries(undefined, true).sort(), ['BFA', 'CIV', 'CMR', 'GHA', 'MLI', 'NER', 'SEN']);
  assert.deepEqual(allowedCountries(['FRA', 'SEN'], true), ['SEN']);
  assert.deepEqual(allowedCountries(['FRA'], true), ['NER']);
  assert.deepEqual(allowedCountries(['UTO'], false), COUNTRY_CODES);
});

test("Cameroon's card is held upright; the other cards lie flat", () => {
  assert.equal(isVerticalCard('CMR'), true);
  for (const c of ['NER', 'MLI', 'BFA', 'SEN', 'CIV', 'GHA']) assert.equal(isVerticalCard(c), false, c);
});
