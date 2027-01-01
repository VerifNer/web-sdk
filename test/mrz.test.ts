import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { checkDigit, LAYOUT_SETS, model, MRZ_CLASSES, MRZ_LAYOUT, mrzChecks, readMrz, toGrayImage, turnClockwise } from '../src/mrz.js';

// The ICAO 9303 specimen (Eriksson) and a TD1 card in the same spirit.
const TD3 = ['P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<', 'L898902C36UTO7408122F1204159ZE184226B<<<<<10'];
const TD1 = ['I<UTOD231458907<<<<<<<<<<<<<<<', '7408122F1204159UTO<<<<<<<<<<<6', 'ERIKSSON<<ANNA<MARIA<<<<<<<<<<'];

test('check digits are ICAO 9303 7-3-1 over digits, letters (A=10) and fillers (0)', () => {
  assert.equal(checkDigit('L898902C3'), '6');
  assert.equal(checkDigit('740812'), '2');
  assert.equal(checkDigit('D23145890'), '7');
});

test('mrzChecks passes the specimens and fails a changed digit', () => {
  assert.deepEqual(mrzChecks('TD3', TD3), [true, true, true, true]);
  assert.deepEqual(mrzChecks('TD1', TD1), [true, true, true, true]);
  const bad = [TD3[0]!, TD3[1]!.replace('7408122', '7408132')];
  assert.deepEqual(mrzChecks('TD3', bad), [true, false, true, false]);
  assert.deepEqual(mrzChecks('TD3', [TD3[0]!, TD3[1]!.slice(1)]), [false, false, false, false], 'a line of the wrong length checks nothing');
});

test('a TD1 number longer than nine characters goes on in the optional field, its check digit last', () => {
  // The AES card's 17 digits: 9 in place, a filler where the check digit would be, then the rest and the digit.
  const full = '12345678901234567';
  const l1 = `IDNER${full.slice(0, 9)}<${full.slice(9)}${checkDigit(full)}`.padEnd(30, '<');
  const l2 = `7408122F1204159NER<<<<<<<<<<<`;
  const lines = [l1, l2 + checkDigit(l1.slice(5, 30) + l2.slice(0, 7) + l2.slice(8, 15) + l2.slice(18, 29)), 'ERIKSSON<<ANNA<<<<<<<<<<<<<<<'];
  assert.deepEqual(mrzChecks('TD1', lines), [true, true, true, true]);
});

test('every position allows its specimen character, and the layouts have the right lengths', () => {
  for (const [fmt, lines] of [['TD3', TD3], ['TD1', TD1]] as const) {
    const sets = LAYOUT_SETS[fmt];
    assert.equal(sets.length, MRZ_LAYOUT[fmt].lines);
    sets.forEach((line, li) => {
      assert.equal(line.length, MRZ_LAYOUT[fmt].chars);
      [...lines[li]!].forEach((c, ci) => assert.ok(line[ci]!.includes(c), `${fmt} line ${li + 1} position ${ci + 1}: ${c}`));
    });
  }
  // Dates hold digits only: an O read there is a 0.
  assert.equal(LAYOUT_SETS.TD3[1]![13], '0123456789');
});

test('the embedded model decodes to the shape the reader expects', () => {
  const m = model();
  assert.ok(m, 'model present');
  assert.equal(m.sizes[0], 12 * 16);
  assert.equal(m.sizes[2], MRZ_CLASSES.length);
  assert.equal(m.w1.length, m.sizes[0] * m.sizes[1]);
});

test('reads the fictitious passport of the status page, and nothing in a blank page', async () => {
  const file = fileURLToPath(new URL('./fixtures/specimen.jpg', import.meta.url));
  const { data, info } = await sharp(file).resize({ width: 960 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const r = readMrz(toGrayImage(data, info.width, info.height), 'TD3');
  assert.ok(r, 'MRZ found');
  assert.equal(r.valid, true, `${r.passed}/${r.total} check digits`);
  assert.equal(r.lines[1]!.slice(0, 10), '13PA048171');
  const blank = { data: new Uint8Array(960 * 680).fill(230), width: 960, height: 680 };
  assert.equal(readMrz(blank, 'TD3'), null);
});

test('turnClockwise moves the right edge to the bottom, read left to right', () => {
  // 3 wide, 2 high: a b c / d e f
  const g = { data: Uint8Array.from([1, 2, 3, 4, 5, 6]), width: 3, height: 2 };
  const t = turnClockwise(g);
  assert.equal(t.width, 2);
  assert.equal(t.height, 3);
  // d a / e b / f c
  assert.deepEqual([...t.data], [4, 1, 5, 2, 6, 3]);
});

test('an MRZ printed up the side, as on the Cameroon card, is read once turned', async () => {
  const file = fileURLToPath(new URL('./fixtures/specimen.jpg', import.meta.url));
  const { data, info } = await sharp(file).resize({ width: 960 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const upright = toGrayImage(data, info.width, info.height);
  // Turned a quarter counter-clockwise: the lines run up the right edge, bottom to top.
  const side = turnClockwise(turnClockwise(turnClockwise(upright)));
  assert.notEqual(readMrz(side, 'TD3')?.valid, true);
  const r = readMrz(turnClockwise(side), 'TD3');
  assert.ok(r, 'MRZ found');
  assert.equal(r.valid, true, `${r.passed}/${r.total} check digits`);
});
