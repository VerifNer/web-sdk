// Downscale and re-encode a capture so a CNI photo travels over 3G. Long edge
// capped at 1600 px, the same size the API normalises to, so nothing is lost
// that the model would have used.
export const MAX_EDGE = 1600;
export const TARGET_BYTES = 300 * 1024;

export async function toJpeg(source: CanvasImageSource & { width?: number; height?: number }, srcW: number, srcH: number, targetBytes = TARGET_BYTES): Promise<Blob> {
  const scale = Math.min(1, MAX_EDGE / Math.max(srcW, srcH));
  const w = Math.round(srcW * scale);
  const h = Math.round(srcH * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(source, 0, 0, w, h);
  // Step the quality down until the file fits; 0.6 is the floor below which
  // the MRZ starts to smear.
  let blob: Blob | null = null;
  for (const q of [0.85, 0.75, 0.65, 0.6]) {
    blob = await encode(canvas, q);
    if (blob.size <= targetBytes) break;
  }
  return blob!;
}

/** A small frame of the liveness burst: long edge `maxEdge`, one fixed quality (15 to 30 KB). */
export async function smallJpeg(source: CanvasImageSource, srcW: number, srcH: number, maxEdge = 320, quality = 0.7): Promise<Blob> {
  const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(srcW * scale);
  canvas.height = Math.round(srcH * scale);
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height);
  return encode(canvas, quality);
}

/** The blob's bytes as base64, for a JSON field. */
export async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), 'image/jpeg', quality));
}

/** A picked file goes through the same resize so the upload budget holds. */
export async function fileToJpeg(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('not an image'));
      i.src = url;
    });
    return await toJpeg(img, img.naturalWidth, img.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}
