// The SDK's MRZ reader end to end on labelled images (render.py's labels.jsonl)
// or on unlabelled ones (--format TD1|TD3 <image> ...): how often the lines are
// found, how often every check digit passes, and, with labels, how often a
// reading that passes is wrong (the number that must stay at zero). Prints
// counts only, never what was read.
//
//   node --import tsx tools/mrz/eval.ts <labels.jsonl> [...]
//   node --import tsx tools/mrz/eval.ts --format TD1 <image> [...]
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { readMrz, type MrzFormat } from '../../src/mrz.js';

const args = process.argv.slice(2);
type Row = { file: string; format: MrzFormat; lines?: string[]; source: string };
let rows: Row[] = [];
if (args[0] === '--format') {
  const format = args[1] as MrzFormat;
  rows = args.slice(2).map((file) => ({ file, format, source: file.split('/').slice(-2, -1)[0] ?? 'image' }));
} else {
  for (const p of args) rows.push(...readFileSync(p, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Row));
}

const by = new Map<string, { n: number; found: number; valid: number; wrongValid: number; exact: number; ms: number }>();
for (const r of rows) {
  const { data, info } = await sharp(r.file).greyscale().raw().toBuffer({ resolveWithObject: true });
  const t0 = performance.now();
  const m = readMrz({ data: new Uint8Array(data.buffer, data.byteOffset, data.length), width: info.width, height: info.height }, r.format);
  const ms = performance.now() - t0;
  const s = by.get(r.source) ?? { n: 0, found: 0, valid: 0, wrongValid: 0, exact: 0, ms: 0 };
  s.n++;
  s.ms += ms;
  if (m) {
    s.found++;
    const exact = r.lines ? m.lines.join() === r.lines.join() : false;
    if (exact) s.exact++;
    if (m.valid) {
      s.valid++;
      // Line 1 of a passport and line 3 of a card carry no check digit: only the checked lines count here.
      const checked = r.format === 'TD3' ? [1] : [0, 1];
      if (r.lines && checked.some((i) => m.lines[i] !== r.lines![i])) s.wrongValid++;
    }
  }
  by.set(r.source, s);
}
const total = { n: 0, found: 0, valid: 0, wrongValid: 0, exact: 0, ms: 0 };
for (const [src, s] of [...by].sort()) {
  console.log(`${src.padEnd(14)} found ${s.found}/${s.n}  valid ${s.valid}/${s.n}  exact ${s.exact}  valid-but-wrong ${s.wrongValid}  ${(s.ms / s.n).toFixed(0)} ms`);
  for (const k of Object.keys(total) as (keyof typeof total)[]) total[k] += s[k];
}
console.log(`${'all'.padEnd(14)} found ${total.found}/${total.n}  valid ${total.valid}/${total.n}  exact ${total.exact}  valid-but-wrong ${total.wrongValid}  ${(total.ms / total.n).toFixed(0)} ms`);
