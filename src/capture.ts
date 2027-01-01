// Camera stage: opens the stream, analyses the region inside the guide frame
// a few times a second, and reports whether the phone is steady on a sharp,
// glare-free view. Capture is a full-resolution grab: the guide plus a margin
// for a document, the whole stage for a selfie.
import { faceProblem, type FaceFinder, type FaceProblem } from './face.js';
import { readMrz, toGrayImage, turnClockwise, type MrzFormat, type MrzReading } from './mrz.js';
import { assess, Stability, toGray, type FrameQuality } from './quality.js';

export type Facing = 'environment' | 'user';

export interface Guide {
  /** Width / height of the cut-out. */
  ratio: number;
  /** Fraction of the stage width the cut-out spans. */
  span: number;
  oval: boolean;
}

export const GUIDES: Record<'cni' | 'cni_old' | 'cni_vertical' | 'passport' | 'selfie', Guide> = {
  cni: { ratio: 85.6 / 54, span: 0.9, oval: false },
  // The paper CNI: one page, taller than wide, photographed open.
  cni_old: { ratio: 0.72, span: 0.78, oval: false },
  // A card held upright (Cameroon's): an ID-1 card, taller than wide.
  cni_vertical: { ratio: 54 / 85.6, span: 0.7, oval: false },
  passport: { ratio: 125 / 88, span: 0.9, oval: false },
  selfie: { ratio: 0.78, span: 0.7, oval: true },
};

/** Fraction of the guide's size kept around it when a document is cropped. */
export const CROP_MARGIN = 0.08;

export interface CaptureCallbacks {
  /**
   * `face`: on the selfie with the detector loaded, what to fix about the face
   * (null: one face, well placed); undefined when faces are not checked.
   * `steady` counts the face too. `mrz`, when the side has an MRZ and the
   * reader is on: whether it read with every check digit valid in the last
   * MRZ_FRESH_MS; undefined otherwise.
   */
  onQuality: (q: FrameQuality, steady: boolean, streak: number, face?: FaceProblem | null, mrz?: boolean) => void;
}

/** The MRZ is read every this many ticks (a tick is 250 ms), on the guide's region at most MRZ_LIVE_WIDTH wide. */
export const MRZ_EVERY = 2;
export const MRZ_LIVE_WIDTH = 960;
/** A valid reading counts this long: the next ones may fail on a frame that moved. */
export const MRZ_FRESH_MS = 1500;

/** Width of the frames the head tracker reads: the face fills a good part of the stage, so this is plenty. */
export const HEAD_FRAME_WIDTH = 360;

export class Camera {
  private stream: MediaStream | null = null;
  private timer: number | null = null;
  private readonly probe = document.createElement('canvas');
  private readonly faceProbe = document.createElement('canvas');
  private readonly stability = new Stability();
  /** Set once the face detector has loaded (selfie only). */
  faces: FaceFinder | null = null;
  /** The MRZ to read on this side (a passport's data page TD3, a card's back TD1); null: none. */
  mrz: MrzFormat | null = null;
  /** The MRZ runs up the side (a vertical card's back): turn the region before reading it. */
  mrzSideways = false;
  private readonly mrzProbe = document.createElement('canvas');
  private ticks = 0;
  private mrzValidAt = 0;

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly guide: Guide,
    private readonly cb: CaptureCallbacks,
  ) {}

  static supported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  }

  async start(facing: Facing): Promise<void> {
    const size = { width: { ideal: 1920 }, height: { ideal: 1440 } };
    try {
      // The selfie needs the front camera: as a mere preference, Chrome on a
      // Pixel 7 Pro traded it for the back camera's larger picture.
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing === 'user' ? { exact: facing } : { ideal: facing }, ...size },
        audio: false,
      });
    } catch (e) {
      // A laptop webcam says nothing of where it faces: take it anyway.
      const name = (e as { name?: unknown } | null)?.name;
      if (facing !== 'user' || (name !== 'OverconstrainedError' && name !== 'NotFoundError')) throw e;
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, ...size }, audio: false });
    }
    this.video.srcObject = this.stream;
    this.video.setAttribute('playsinline', 'true');
    this.video.muted = true;
    await this.video.play();
    this.stability.reset();
    this.timer = window.setInterval(() => this.tick(), 250);
  }

  stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
  }

  /** The region of the video that sits under the guide, in video pixels. */
  private region(): { x: number; y: number; w: number; h: number } {
    const vw = this.video.videoWidth;
    const vh = this.video.videoHeight;
    // The video is object-fit: cover inside a 3:4 stage; work out the visible crop.
    const stageRatio = 3 / 4;
    let visW = vw;
    let visH = vh;
    if (vw / vh > stageRatio) visW = vh * stageRatio;
    else visH = vw / stageRatio;
    const w = visW * this.guide.span;
    const h = w / this.guide.ratio;
    return { x: (vw - w) / 2, y: (vh - h) / 2, w, h: Math.min(h, visH) };
  }

  private tick(): void {
    if (!this.video.videoWidth) return;
    const r = this.region();
    const pw = 320;
    const ph = Math.round((pw * r.h) / r.w);
    this.probe.width = pw;
    this.probe.height = ph;
    const ctx = this.probe.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(this.video, r.x, r.y, r.w, r.h, 0, 0, pw, ph);
    const data = ctx.getImageData(0, 0, pw, ph).data;
    const q = assess(toGray(data, pw, ph), pw, ph);
    const face = this.faces ? this.faceCheck() : undefined;
    // In the dark the detector sees nothing: light comes first.
    const steady = this.stability.push({ problem: q.problem === 'dark' ? 'dark' : (face ?? q.problem) });
    let mrz: boolean | undefined;
    if (this.mrz) {
      // Only on a view that is otherwise fine: a blurred or dark frame cannot read.
      if (q.problem === null && this.ticks++ % MRZ_EVERY === 0 && this.readMrzLive()?.valid) this.mrzValidAt = Date.now();
      mrz = Date.now() - this.mrzValidAt < MRZ_FRESH_MS;
    }
    this.cb.onQuality(q, steady, this.stability.count, face, mrz);
  }

  /** The MRZ under the guide, from the live video. */
  private readMrzLive(): MrzReading | null {
    const r = this.region();
    const scale = Math.min(1, MRZ_LIVE_WIDTH / r.w);
    const w = Math.round(r.w * scale);
    const h = Math.round(r.h * scale);
    this.mrzProbe.width = w;
    this.mrzProbe.height = h;
    const ctx = this.mrzProbe.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(this.video, r.x, r.y, r.w, r.h, 0, 0, w, h);
    try {
      const g = toGrayImage(ctx.getImageData(0, 0, w, h).data, w, h);
      return readMrz(this.mrzSideways ? turnClockwise(g) : g, this.mrz!);
    } catch {
      return null;
    }
  }

  /** Faces over the whole visible stage, at a size small enough for a modest phone. */
  private faceCheck(): FaceProblem | null {
    const vw = this.video.videoWidth;
    const vh = this.video.videoHeight;
    const stageRatio = 3 / 4;
    let w = vw;
    let h = vh;
    if (vw / vh > stageRatio) w = vh * stageRatio;
    else h = vw / stageRatio;
    const fw = 180;
    const fh = Math.round(fw / stageRatio);
    this.faceProbe.width = fw;
    this.faceProbe.height = fh;
    const ctx = this.faceProbe.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(this.video, (vw - w) / 2, (vh - h) / 2, w, h, 0, 0, fw, fh);
    const gray = toGray(ctx.getImageData(0, 0, fw, fh).data, fw, fh);
    return faceProblem(this.faces!.detect(gray, fw, fh), fw, fh, this.guide);
  }

  private readonly headProbe = document.createElement('canvas');

  /**
   * The visible stage, unmirrored, HEAD_FRAME_WIDTH wide: what the head
   * tracker reads during the liveness turns. One canvas, reused: read it
   * before the next call.
   */
  headFrame(): HTMLCanvasElement {
    const vw = this.video.videoWidth;
    const vh = this.video.videoHeight;
    const stageRatio = 3 / 4;
    let w = vw;
    let h = vh;
    if (vw / vh > stageRatio) w = vh * stageRatio;
    else h = vw / stageRatio;
    const c = this.headProbe;
    if (c.width !== HEAD_FRAME_WIDTH) {
      c.width = HEAD_FRAME_WIDTH;
      c.height = Math.round(HEAD_FRAME_WIDTH / stageRatio);
    }
    c.getContext('2d')!.drawImage(this.video, (vw - w) / 2, (vh - h) / 2, w, h, 0, 0, c.width, c.height);
    return c;
  }

  /** The MRZ of a grabbed shot, read at its own resolution (at most twice the live width). */
  static readShot(shot: { canvas: HTMLCanvasElement; width: number; height: number }, format: MrzFormat, sideways = false): MrzReading | null {
    try {
      const scale = Math.min(1, (MRZ_LIVE_WIDTH * 2) / shot.width);
      const c = document.createElement('canvas');
      c.width = Math.round(shot.width * scale);
      c.height = Math.round(shot.height * scale);
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(shot.canvas, 0, 0, c.width, c.height);
      const g = toGrayImage(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      return readMrz(sideways ? turnClockwise(g) : g, format);
    } catch {
      return null;
    }
  }

  /**
   * Full-resolution grab as a canvas. A document is cropped to the guide plus
   * CROP_MARGIN on each side, so the model sees the card or the passport's data
   * page and not the facing page, fingers or table, while a slightly misaligned
   * document keeps its edges and MRZ. A selfie keeps the whole stage.
   */
  grab(crop: boolean): { canvas: HTMLCanvasElement; width: number; height: number } {
    const vw = this.video.videoWidth;
    const vh = this.video.videoHeight;
    // The video is object-fit: cover inside a 3:4 stage.
    const stageRatio = 3 / 4;
    let visW = vw;
    let visH = vh;
    if (vw / vh > stageRatio) visW = vh * stageRatio;
    else visH = vw / stageRatio;
    let x = (vw - visW) / 2;
    let y = (vh - visH) / 2;
    let w = visW;
    let h = visH;
    if (crop) {
      const r = this.region();
      const mx = r.w * CROP_MARGIN;
      const my = r.h * CROP_MARGIN;
      const left = Math.max(x, r.x - mx);
      const top = Math.max(y, r.y - my);
      w = Math.min(x + visW, r.x + r.w + mx) - left;
      h = Math.min(y + visH, r.y + r.h + my) - top;
      x = left;
      y = top;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w);
    canvas.height = Math.round(h);
    canvas.getContext('2d')!.drawImage(this.video, x, y, w, h, 0, 0, canvas.width, canvas.height);
    return { canvas, width: canvas.width, height: canvas.height };
  }
}
