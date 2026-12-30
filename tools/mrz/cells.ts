// Cuts the cells of every image render.py wrote, with the SDK's own code
// (findMrz, cells), so the network trains on exactly what it will see.
//
//   node --import tsx tools/mrz/cells.ts <labels.jsonl> <out.bin>
//
// out.bin: uint32 count, then per cell CELL_W*CELL_H uint8 values (0..255),
// a uint8 class index and a uint8 source index; sources are listed in
// out.bin.json. Prints how often the lines were found, per source.
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { CELL_H, CELL_W, LAYOUT_SETS, MRZ_CLASSES, MRZ_LAYOUT, cells, findMrz, type MrzFormat } from '../../src/mrz.js';

const [labelsPath, outPath] = process.argv.slice(2);
if (!labelsPath || !outPath) throw new Error('usage: cells.ts <labels.jsonl> <out.bin>');
const rows = readFileSync(labelsPath, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { file: string; format: MrzFormat; lines: string[]; source: string });

const D = CELL_W * CELL_H;
const chunks: Buffer[] = [];
const sources: string[] = [];
const found = new Map<string, [number, number]>();
let count = 0;
for (const r of rows) {
  const { data, info } = await sharp(r.file).greyscale().raw().toBuffer({ resolveWithObject: true });
  const g = { data: new Uint8Array(data.buffer, data.byteOffset, data.length), width: info.width, height: info.height };
  const geo = findMrz(g, r.format);
  const tally = found.get(r.source) ?? [0, 0];
  tally[1]++;
  found.set(r.source, tally);
  if (!geo) continue;
  tally[0]++;
  let si = sources.indexOf(r.source);
  if (si < 0) si = sources.push(r.source) - 1;
  const cs = cells(geo.image, geo.lines, MRZ_LAYOUT[r.format].chars);
  cs.forEach((line, li) => {
    // A label line holding a character its positions cannot (a digit in a name) is a misread label: left out.
    const label = r.lines[li]!;
    if ([...label].some((c, ci) => !LAYOUT_SETS[r.format][li]![ci]!.includes(c))) return;
    line.forEach((cell, ci) => {
      const b = Buffer.alloc(D + 2);
      for (let i = 0; i < D; i++) b[i] = Math.round(cell[i]! * 255);
      b[D] = MRZ_CLASSES.indexOf(r.lines[li]![ci]!);
      b[D + 1] = si;
      chunks.push(b);
      count++;
    });
  });
}
const head = Buffer.alloc(4);
head.writeUInt32LE(count);
writeFileSync(outPath, Buffer.concat([head, ...chunks]));
writeFileSync(`${outPath}.json`, JSON.stringify({ sources, cell: [CELL_W, CELL_H] }));
for (const [s, [ok, n]] of [...found].sort()) console.log(`${s.padEnd(12)} lines found ${ok}/${n}`);
console.log(`${count} cells`);
