// Reads the MRZ in the browser, so the camera knows the photo is readable
// before it is taken. Pure and dependency-free: find the MRZ's text lines,
// cut each into its 44 or 30 cells (the font has a fixed pitch), classify every
// cell with a small network (mrz-model.ts) restricted to what the position may
// hold, and let the check digits decide. A reading counts only when every
// check digit, the composite included, passes: by chance that is about one in
// a hundred thousand, so a valid reading means a legible MRZ.
//
// It advises the capture; the server reads the MRZ again and decides.
// tools/mrz/ trains the model with this same code (cells()), so what is
// trained is what runs.
import { MRZ_MODEL } from './mrz-model.js';

export type MrzFormat = 'TD1' | 'TD3';
export const MRZ_LAYOUT: Record<MrzFormat, { lines: number; chars: number }> = {
  TD1: { lines: 3, chars: 30 },
  TD3: { lines: 2, chars: 44 },
};
export const MRZ_CLASSES = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ<';
/** A cell is sampled to this many columns and rows before the network sees it. */
export const CELL_W = 12;
export const CELL_H = 16;

export interface MrzReading {
  format: MrzFormat;
  lines: string[];
  /** Every check digit, composite included, passes. */
  valid: boolean;
  /** Check digits that pass, out of `total`. */
  passed: number;
  total: number;
}

/** A grey image, one byte a pixel, row by row. */
export interface Gray {
  data: Uint8Array;
  width: number;
  height: number;
}

/**
 * `g` turned a quarter clockwise. A vertical card's MRZ runs up its right edge,
 * bottom to top: turned, it lies along the bottom, left to right, where
 * `readMrz` looks.
 */
export function turnClockwise(g: Gray): Gray {
  const { width: W, height: H } = g;
  const data = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const row = y * W;
    const col = H - 1 - y;
    for (let x = 0; x < W; x++) data[x * H + col] = g.data[row + x]!;
  }
  return { data, width: H, height: W };
}

export function toGrayImage(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Gray {
  const data = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < data.length; i++, j += 4) data[i] = (rgba[j]! * 77 + rgba[j + 1]! * 150 + rgba[j + 2]! * 29) >> 8;
  return { data, width, height };
}

// ── Check digits ─────────────────────────────────────────────────────────

const charValue = (c: string): number => (c === '<' ? 0 : c >= '0' && c <= '9' ? c.charCodeAt(0) - 48 : c.charCodeAt(0) - 55);

export function checkDigit(s: string): string {
  let t = 0;
  for (let i = 0; i < s.length; i++) t += charValue(s[i]!) * [7, 3, 1][i % 3]!;
  return String(t % 10);
}

/** Each check of the MRZ, in order: document number, birth, expiry, composite. */
export function mrzChecks(format: MrzFormat, lines: string[]): boolean[] {
  const ok = (data: string, digit: string | undefined) => digit !== undefined && /\d/.test(digit) && checkDigit(data) === digit;
  if (format === 'TD3') {
    const l = lines[1] ?? '';
    if (l.length !== 44) return [false, false, false, false];
    return [ok(l.slice(0, 9), l[9]), ok(l.slice(13, 19), l[19]), ok(l.slice(21, 27), l[27]), ok(l.slice(0, 10) + l.slice(13, 20) + l.slice(21, 43), l[43])];
  }
  const [a = '', b = ''] = lines;
  if (a.length !== 30 || b.length !== 30) return [false, false, false, false];
  // A number longer than 9 characters goes on in the optional field, its check digit last (ICAO 9303-5, note j).
  let doc: boolean;
  if (a[14] === '<') {
    const rest = a.slice(15).split('<')[0] ?? '';
    doc = rest.length >= 2 && ok(a.slice(5, 14) + rest.slice(0, -1), rest.slice(-1));
  } else doc = ok(a.slice(5, 14), a[14]);
  return [doc, ok(b.slice(0, 6), b[6]), ok(b.slice(8, 14), b[14]), ok(a.slice(5, 30) + b.slice(0, 7) + b.slice(8, 15) + b.slice(18, 29), b[29])];
}

// ── What each position may hold ──────────────────────────────────────────

const DIGITS = '0123456789';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const A = LETTERS + '<';
const N = DIGITS;
const X = DIGITS + LETTERS + '<';
const S = 'MFX<';

/** The characters allowed at each position of each line, as class masks. */
const allowed = (spec: [string, number][]): string[] => spec.flatMap(([set, n]) => Array<string>(n).fill(set));
export const LAYOUT_SETS: Record<MrzFormat, string[][]> = {
  TD3: [allowed([[A, 44]]), allowed([[X, 9], [N, 1], [A, 3], [N, 7], [S, 1], [N, 7], [X, 14], [N + '<', 1], [N, 1]])],
  TD1: [allowed([[A, 5], [X, 9], [N + '<', 1], [X, 15]]), allowed([[N, 7], [S, 1], [N, 7], [A, 3], [X, 11], [N, 1]]), allowed([[A, 30]])],
};

// ── Finding the lines ────────────────────────────────────────────────────

/** Ink where a pixel is darker than its neighbourhood's mean by `k`. */
function binarize(g: Gray, win: number, k: number): Uint8Array {
  const { data, width: w, height: h } = g;
  const W = w + 1;
  const sum = new Uint32Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += data[y * w + x]!;
      sum[(y + 1) * W + x + 1] = sum[y * W + x + 1]! + row;
    }
  }
  const r = Math.max(1, win >> 1);
  const ink = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w, x + r + 1);
      const s = sum[y1 * W + x1]! - sum[y0 * W + x1]! - sum[y1 * W + x0]! + sum[y0 * W + x0]!;
      const mean = s / ((x1 - x0) * (y1 - y0));
      const v = data[y * w + x]!;
      // Relative and absolute: on a dark table, noise alone is 30 % of the mean.
      ink[y * w + x] = v < mean * (1 - k) && mean - v > 14 ? 1 : 0;
    }
  }
  return ink;
}

interface Blob {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  cx: number;
  cy: number;
  n: number;
}

/** 8-connected ink blobs within rows [top, bottom). */
function blobs(ink: Uint8Array, w: number, top: number, bottom: number): Blob[] {
  const seen = new Uint8Array(w * (bottom - top));
  const out: Blob[] = [];
  const stack: number[] = [];
  for (let y = top; y < bottom; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y - top) * w + x;
      if (seen[i] || !ink[y * w + x]) continue;
      const b: Blob = { x0: x, x1: x, y0: y, y1: y, cx: 0, cy: 0, n: 0 };
      seen[i] = 1;
      stack.push(x, y);
      while (stack.length) {
        const py = stack.pop()!;
        const px = stack.pop()!;
        b.n++;
        b.cx += px;
        b.cy += py;
        if (px < b.x0) b.x0 = px;
        if (px > b.x1) b.x1 = px;
        if (py < b.y0) b.y0 = py;
        if (py > b.y1) b.y1 = py;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = py + dy;
          if (ny < top || ny >= bottom) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = px + dx;
            if (nx < 0 || nx >= w) continue;
            const j = (ny - top) * w + nx;
            if (seen[j] || !ink[ny * w + nx]) continue;
            seen[j] = 1;
            stack.push(nx, ny);
          }
        }
      }
      b.cx /= b.n;
      b.cy /= b.n;
      out.push(b);
    }
  }
  return out;
}

const median = (v: number[]): number => {
  if (v.length === 0) return 0;
  const s = [...v].sort((a, b) => a - b);
  return s[s.length >> 1]!;
};

/** Where a line's cells are: centre of cell i at (a + p·i, ya + yb·x), glyph height `hc`. */
export interface LineGeometry {
  a: number;
  p: number;
  ya: number;
  yb: number;
  hc: number;
  /** Cells found on the line: the MRZ's count, or a few more before findMrz trims it. */
  span: number;
}

/**
 * The bands of rows dense with ink transitions (text lines), bottom-most
 * first. An MRZ line crosses at least one transition per character.
 */
function textBands(ink: Uint8Array, w: number, h: number, from: number, minTransitions: number, lineHeight: number): [number, number][] {
  const t = new Float32Array(h);
  for (let y = from; y < h; y++) {
    let n = 0;
    for (let x = 1; x < w; x++) if (ink[y * w + x] !== ink[y * w + x - 1]) n++;
    t[y] = n;
  }
  let max = 0;
  for (let y = from; y < h; y++) max = Math.max(max, t[y]!);
  const tau = Math.max(minTransitions, max * 0.3);
  const bands: [number, number][] = [];
  let start = -1;
  for (let y = from; y <= h; y++) {
    const on = y < h && t[y]! >= tau;
    if (on && start < 0) start = y;
    if (!on && start >= 0) {
      if (y - start >= 4) bands.push([start, y]);
      start = -1;
    }
  }
  // A gap of a row or two inside one line closes.
  const merged: [number, number][] = [];
  for (const b of bands) {
    const last = merged[merged.length - 1];
    if (last && b[0] - last[1] <= 1) last[1] = b[1];
    else merged.push([b[0], b[1]]);
  }
  // Two lines blurred into one band: split where the transitions are fewest, while the band is
  // taller than a line can be.
  const split: [number, number][] = [];
  const queue = [...merged];
  while (queue.length) {
    const [a, b] = queue.shift()!;
    if (b - a > lineHeight * 1.6) {
      let at = -1;
      let low = Infinity;
      for (let y = a + Math.floor(lineHeight * 0.6); y < b - lineHeight * 0.6; y++) {
        if (t[y]! < low) {
          low = t[y]!;
          at = y;
        }
      }
      if (at > 0) {
        queue.unshift([a, at], [at + 1, b]);
        continue;
      }
    }
    if (b - a >= 4) split.push([a, b]);
  }
  return split.sort((p, q) => q[0] - p[0]);
}

/** The geometry of one text line of `n` cells within rows [y0, y1), or null when it does not hold n evenly spaced characters. */
function lineGeometry(ink: Uint8Array, w: number, h: number, y0: number, y1: number, n: number): LineGeometry | null {
  const bh = y1 - y0;
  const pad = Math.ceil(bh * 0.35);
  const top = Math.max(0, y0 - pad);
  const bottom = Math.min(h, y1 + pad);
  // Characters: not specks, not wider than two cells, and never from the top of the window to its
  // bottom (the document's edge against the table, a fold, a finger).
  const all = blobs(ink, w, top, bottom).filter(
    (b) => b.y1 - b.y0 + 1 >= bh * 0.3 && b.x1 - b.x0 + 1 <= (w / n) * 2.2 && b.n >= 3 && !(b.y0 <= top && b.y1 >= bottom - 1) && b.y1 - b.y0 + 1 <= bh * 1.7,
  );
  if (all.length < n * 0.6) return null;
  // Strokes of one character that broke apart count once: blobs overlapping in x merge.
  all.sort((a, b) => a.cx - b.cx);
  const chars: Blob[] = [];
  for (const b of all) {
    const last = chars[chars.length - 1];
    if (last && b.x0 <= last.x1 - 1) {
      const m = last.n + b.n;
      last.cx = (last.cx * last.n + b.cx * b.n) / m;
      last.cy = (last.cy * last.n + b.cy * b.n) / m;
      last.n = m;
      last.x0 = Math.min(last.x0, b.x0);
      last.x1 = Math.max(last.x1, b.x1);
      last.y0 = Math.min(last.y0, b.y0);
      last.y1 = Math.max(last.y1, b.y1);
    } else chars.push({ ...b });
  }
  const gaps: number[] = [];
  for (let i = 1; i < chars.length; i++) gaps.push(chars[i]!.cx - chars[i - 1]!.cx);
  const p0 = median(gaps);
  if (p0 < 4) return null;
  // Neighbours that touch (fillers "<<" in a blurred photo) make one blob as wide as several cells:
  // it stands for that many characters, a pitch apart.
  for (let i = 0; i < chars.length; i++) {
    const b = chars[i]!;
    const k = Math.round((b.x1 - b.x0 + 1 + p0 * 0.3) / p0);
    if (k < 2) continue;
    const parts: Blob[] = [];
    const mid = (b.x0 + b.x1) / 2;
    for (let j = 0; j < k; j++) {
      const cx = mid + (j - (k - 1) / 2) * p0;
      parts.push({ ...b, cx, x0: Math.round(cx - p0 * 0.4), x1: Math.round(cx + p0 * 0.4), n: Math.round(b.n / k) });
    }
    chars.splice(i, 1, ...parts);
    i += k - 1;
  }
  // The longest run of blobs spaced by whole pitches: noise beside the line falls out.
  let best: { from: number; to: number; idx: number[] } | null = null;
  let from = 0;
  let idx = [0];
  for (let i = 1; i <= chars.length; i++) {
    const g = i < chars.length ? chars[i]!.cx - chars[i - 1]!.cx : Infinity;
    const steps = Math.round(g / p0);
    if (i < chars.length && g >= p0 * 0.6 && steps <= 3 && Math.abs(g - steps * p0) < p0 * 0.4) {
      idx.push(idx[idx.length - 1]! + steps);
      continue;
    }
    if (!best || idx.length > best.idx.length) best = { from, to: i, idx };
    from = i;
    idx = [0];
  }
  if (!best) return null;
  const run = chars.slice(best.from, best.to);
  const span = best.idx[best.idx.length - 1]! + 1;
  // A line may pick up a mark or two beyond its ends (a hologram, the card's edge): up to 4 extra
  // cells are kept here, and findMrz trims them against the other lines.
  if (span < n || span > n + 4 || run.length < n * 0.8) return null;
  // Least squares: centre = a + p·index; vertical centre = ya + yb·x (the line may tilt).
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  run.forEach((b, i) => {
    const k = best!.idx[i]!;
    sx += k;
    sy += b.cx;
    sxx += k * k;
    sxy += k * b.cx;
  });
  const m = run.length;
  const p = (m * sxy - sx * sy) / (m * sxx - sx * sx);
  const a = (sy - p * sx) / m;
  const heights = run.map((b) => b.y1 - b.y0 + 1);
  const hc = median(heights.filter((v) => v >= median(heights)));
  const tall = run.filter((b) => b.y1 - b.y0 + 1 >= hc * 0.8);
  let tx = 0, ty = 0, txx = 0, txy = 0;
  for (const b of tall) {
    const c = (b.y0 + b.y1) / 2;
    tx += b.cx;
    ty += c;
    txx += b.cx * b.cx;
    txy += b.cx * c;
  }
  const q = tall.length;
  const den = q * txx - tx * tx;
  const yb = q > 1 && den !== 0 ? (q * txy - tx * ty) / den : 0;
  const ya = q > 0 ? (ty - yb * tx) / q : (y0 + y1) / 2;
  return { a, p, ya, yb, hc, span };
}

/**
 * The slope (tan of the angle) that lines the ink of the bottom of the image
 * up best: the one whose row histogram is sharpest, within ±6°.
 */
function skew(ink: Uint8Array, w: number, h: number, from: number): number {
  const xs: number[] = [];
  const ys: number[] = [];
  const step = Math.max(1, Math.round(Math.sqrt(((h - from) * w) / 60000)));
  for (let y = from; y < h; y += step) for (let x = 0; x < w; x += step) if (ink[y * w + x]) xs.push(x), ys.push(y);
  let best = 0;
  let bestScore = -1;
  // Bins as tall as the sampling step: finer ones favour 0°, where the sampled rows fall on exact bins.
  const hist = new Float32Array(Math.ceil((h + w) / step) + 1);
  for (let deg = -6; deg <= 6.001; deg += 0.4) {
    const t = Math.tan((deg * Math.PI) / 180);
    hist.fill(0);
    for (let i = 0; i < xs.length; i++) {
      const b = Math.floor((ys[i]! - (xs[i]! - w / 2) * t + w / 2) / step);
      if (b >= 0 && b < hist.length) hist[b]!++;
    }
    let score = 0;
    for (let i = 0; i < hist.length; i++) score += hist[i]! * hist[i]!;
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

/** `g` sheared so that lines of slope `t` become horizontal (small angles: a shear is a rotation). */
function deskew(g: Gray, t: number): Gray {
  if (t === 0) return g;
  const { data, width: w, height: h } = g;
  const out = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) {
    const dy = (x - w / 2) * t;
    for (let y = 0; y < h; y++) {
      const sy = y + dy;
      const y0 = Math.floor(sy);
      const f = sy - y0;
      const a = data[Math.min(h - 1, Math.max(0, y0)) * w + x]!;
      const b = data[Math.min(h - 1, Math.max(0, y0 + 1)) * w + x]!;
      out[y * w + x] = a + (b - a) * f;
    }
  }
  return { data: out, width: w, height: h };
}

export interface MrzFound {
  /** The image the lines were found in (straightened); cells() reads this one. */
  image: Gray;
  lines: LineGeometry[];
}

/**
 * The MRZ's lines in `g`, top line first; null when the bottom of the image
 * does not hold `format`'s lines.
 */
export function findMrz(g: Gray, format: MrzFormat): MrzFound | null {
  const { lines, chars } = MRZ_LAYOUT[format];
  const { width: w, height: h } = g;
  // A character is about w / chars wide when the MRZ spans the image; the window spans a few of them.
  const win = Math.max(9, Math.round((w / chars) * 2.5)) | 1;
  const from = Math.floor(h * 0.3);
  const t = skew(binarize(g, win, 0.12), w, h, from);
  const image = deskew(g, t);
  const ink = binarize(image, win, 0.12);
  // A line is about a pitch high, and the MRZ spans at most the width.
  const bands = textBands(ink, w, h, from, chars * 0.8, (w / chars) * 1.25);
  const found: LineGeometry[] = [];
  for (const [y0, y1] of bands) {
    const geo = lineGeometry(ink, w, h, y0, y1, chars);
    if (geo) found.unshift(geo);
    else if (found.length) break;
    if (found.length === lines) break;
  }
  if (found.length !== lines) return null;
  // The lines of one MRZ share their pitch.
  const ps = found.map((f) => f.p);
  if (Math.max(...ps) / Math.min(...ps) > 1.12) return null;
  // ...and their left margin: a line with extra cells keeps the window that starts where the
  // exact lines start (the leftmost window when none is exact).
  const exact = found.filter((f) => f.span === chars);
  const ref = exact.length ? median(exact.map((f) => f.a)) : null;
  for (const f of found) {
    if (f.span === chars) continue;
    let best = 0;
    if (ref !== null) {
      for (let o = 1; o <= f.span - chars; o++) if (Math.abs(f.a + o * f.p - ref) < Math.abs(f.a + best * f.p - ref)) best = o;
      if (Math.abs(f.a + best * f.p - ref) > f.p * 0.5) return null;
    }
    f.a += best * f.p;
    f.span = chars;
  }
  return { image, lines: found };
}

// ── Cells ────────────────────────────────────────────────────────────────

/**
 * Every cell of every line as CELL_W × CELL_H values in [0, 1], ink high,
 * normalised to the line's own paper and ink levels. What the network reads.
 */
export function cells(g: Gray, geo: LineGeometry[], chars: number): Float32Array[][] {
  const { data, width: w, height: h } = g;
  const px = (x: number, y: number) => {
    const xi = Math.min(w - 1, Math.max(0, Math.round(x)));
    const yi = Math.min(h - 1, Math.max(0, Math.round(y)));
    return data[yi * w + xi]!;
  };
  return geo.map((L) => {
    // Paper and ink levels of the line: high and low percentiles over its box.
    const samples: number[] = [];
    for (let i = 0; i < chars; i += 1) {
      const cx = L.a + L.p * i;
      const cy = L.ya + L.yb * cx;
      for (let s = 0; s < 12; s++) samples.push(px(cx + (((s % 4) - 1.5) / 3) * L.p * 0.8, cy + ((Math.floor(s / 4) - 1) / 1.5) * L.hc * 0.5));
    }
    samples.sort((a, b) => a - b);
    const inkLevel = samples[Math.floor(samples.length * 0.05)]!;
    const paper = samples[Math.floor(samples.length * 0.9)]!;
    const range = Math.max(24, paper - inkLevel);
    const out: Float32Array[] = [];
    const cw = L.p;
    const ch = L.hc * 1.4;
    for (let i = 0; i < chars; i++) {
      const cx = L.a + L.p * i;
      const cy = L.ya + L.yb * cx;
      const v = new Float32Array(CELL_W * CELL_H);
      for (let r = 0; r < CELL_H; r++) {
        for (let c = 0; c < CELL_W; c++) {
          // 2 × 2 samples per output pixel: a little area averaging at any scale.
          let acc = 0;
          for (let sy = 0; sy < 2; sy++) {
            for (let sx = 0; sx < 2; sx++) {
              const x = cx - cw / 2 + ((c + (sx + 0.5) / 2) / CELL_W) * cw;
              const y = cy - ch / 2 + ((r + (sy + 0.5) / 2) / CELL_H) * ch;
              acc += px(x, y);
            }
          }
          v[r * CELL_W + c] = Math.min(1, Math.max(0, (paper - acc / 4) / range));
        }
      }
      out.push(v);
    }
    return out;
  });
}

// ── The network ──────────────────────────────────────────────────────────

export interface MrzModel {
  /** Layer sizes: input, hidden, classes. */
  sizes: [number, number, number];
  /** int8 weights, row-major [out][in], then the biases as float32, per layer; scale per layer. */
  w1: Int8Array;
  s1: number;
  b1: Float32Array;
  w2: Int8Array;
  s2: number;
  b2: Float32Array;
}

let decoded: MrzModel | null = null;

/** The embedded model, decoded once. Null when it is missing or the wrong shape. */
export function model(): MrzModel | null {
  if (decoded) return decoded;
  try {
    const raw = Uint8Array.from(atob(MRZ_MODEL), (c) => c.charCodeAt(0));
    const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    let o = 0;
    const u16 = () => {
      const v = view.getUint16(o, true);
      o += 2;
      return v;
    };
    const f32 = () => {
      const v = view.getFloat32(o, true);
      o += 4;
      return v;
    };
    const i8 = (n: number) => {
      const v = new Int8Array(raw.buffer, raw.byteOffset + o, n);
      o += n;
      return v;
    };
    const fa = (n: number) => {
      const v = new Float32Array(n);
      for (let i = 0; i < n; i++) v[i] = f32();
      return v;
    };
    const sizes: [number, number, number] = [u16(), u16(), u16()];
    if (sizes[0] !== CELL_W * CELL_H || sizes[2] !== MRZ_CLASSES.length) return null;
    const s1 = f32();
    const w1 = i8(sizes[0] * sizes[1]);
    const b1 = fa(sizes[1]);
    const s2 = f32();
    const w2 = i8(sizes[1] * sizes[2]);
    const b2 = fa(sizes[2]);
    decoded = { sizes, w1, s1, b1, w2, s2, b2 };
    return decoded;
  } catch {
    return null;
  }
}

/** Class scores (logits) of one cell. */
export function scores(m: MrzModel, x: Float32Array): Float32Array {
  const [nin, nh, nout] = m.sizes;
  const hidden = new Float32Array(nh);
  for (let j = 0; j < nh; j++) {
    let s = 0;
    const row = j * nin;
    for (let i = 0; i < nin; i++) s += m.w1[row + i]! * x[i]!;
    hidden[j] = Math.max(0, s * m.s1 + m.b1[j]!);
  }
  const out = new Float32Array(nout);
  for (let k = 0; k < nout; k++) {
    let s = 0;
    const row = k * nh;
    for (let j = 0; j < nh; j++) s += m.w2[row + j]! * hidden[j]!;
    out[k] = s * m.s2 + m.b2[k]!;
  }
  return out;
}

/**
 * Reads the MRZ of `format` in the bottom of `g` (the guide's region: a
 * passport's data page, a card's back). Null when no MRZ is found there or the
 * model is missing.
 */
export function readMrz(g: Gray, format: MrzFormat): MrzReading | null {
  const m = model();
  if (!m) return null;
  const found = findMrz(g, format);
  if (!found) return null;
  const { chars } = MRZ_LAYOUT[format];
  const sets = LAYOUT_SETS[format];
  const lines = cells(found.image, found.lines, chars).map((row, li) =>
    row
      .map((cell, ci) => {
        const sc = scores(m, cell);
        const ok = sets[li]![ci]!;
        let best = -Infinity;
        let ch = '<';
        for (let k = 0; k < MRZ_CLASSES.length; k++) {
          const c = MRZ_CLASSES[k]!;
          if (ok.includes(c) && sc[k]! > best) {
            best = sc[k]!;
            ch = c;
          }
        }
        return ch;
      })
      .join(''),
  );
  const checks = mrzChecks(format, lines);
  const passed = checks.filter(Boolean).length;
  return { format, lines, valid: passed === checks.length, passed, total: checks.length };
}
