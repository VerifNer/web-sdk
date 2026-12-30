// Frame quality, pure functions over grayscale bytes so they run identically
// in the browser, in a worker and under node:test. The thresholds mirror the
// server's blur gate (Laplacian variance) so a frame the SDK accepts is one
// the API will not reject as unreadable.

/** Luma of an RGBA buffer, row-major, one byte per pixel. */
export function toGray(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = (rgba[p]! * 77 + rgba[p + 1]! * 150 + rgba[p + 2]! * 29) >> 8;
  }
  return out;
}

/** Variance of the 3×3 Laplacian. Higher is sharper; flat images score near 0. */
export function sharpness(gray: Uint8Array, width: number, height: number): number {
  if (width < 3 || height < 3) return 0;
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const i = row + x;
      const l = 4 * gray[i]! - gray[i - 1]! - gray[i + 1]! - gray[i - width]! - gray[i + width]!;
      sum += l;
      sumSq += l * l;
      n++;
    }
  }
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

/** Fraction of pixels blown out to near white: specular glare on a laminated card. */
export function glare(gray: Uint8Array, threshold = 250): number {
  let hot = 0;
  for (let i = 0; i < gray.length; i++) if (gray[i]! >= threshold) hot++;
  return hot / gray.length;
}

/** Mean luma, to refuse frames shot in the dark. */
export function brightness(gray: Uint8Array): number {
  let s = 0;
  for (let i = 0; i < gray.length; i++) s += gray[i]!;
  return s / gray.length;
}

export interface FrameQuality {
  sharpness: number;
  glare: number;
  brightness: number;
  /** Null when the frame is good; otherwise the reason to show the user. */
  problem: 'blur' | 'glare' | 'dark' | null;
}

export const QUALITY = {
  /** Same floor as the API's BLUR_FLOOR, measured on a ~320 px wide crop. */
  minSharpness: 12,
  maxGlare: 0.04,
  minBrightness: 40,
} as const;

export function assess(gray: Uint8Array, width: number, height: number, q = QUALITY): FrameQuality {
  const s = sharpness(gray, width, height);
  const g = glare(gray);
  const b = brightness(gray);
  const problem = b < q.minBrightness ? 'dark' : g > q.maxGlare ? 'glare' : s < q.minSharpness ? 'blur' : null;
  return { sharpness: s, glare: g, brightness: b, problem };
}

/**
 * Auto-capture gate: the last `need` assessments must all be clean. A single
 * good frame is luck; several in a row means the phone is held still.
 */
export class Stability {
  private streak = 0;
  constructor(private readonly need = 6) {}
  push(q: { problem: unknown }): boolean {
    this.streak = q.problem === null ? this.streak + 1 : 0;
    return this.streak >= this.need;
  }
  get count(): number {
    return this.streak;
  }
  reset(): void {
    this.streak = 0;
  }
}
