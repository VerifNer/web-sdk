/** Relative luminance of a #RRGGBB colour, to pick readable text on it. */
export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const INK = '#0b0c0e';

/**
 * The text colour for a #RRGGBB background: white or near-black, whichever
 * contrasts more (WCAG ratio). A fixed luminance cut-off of 0.55 put white
 * on orange, green or sky blue at about 2:1; this keeps white only where it
 * reads, from about 4.6:1 (luminance below about 0.19). The React Native SDK
 * has the same rule in src/core/theme.ts.
 */
export function textOn(hex: string): string {
  const l = luminance(hex);
  const white = 1.05 / (l + 0.05);
  const ink = (l + 0.05) / (luminance(INK) + 0.05);
  return white >= ink ? '#ffffff' : INK;
}
