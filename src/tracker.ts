// Head tracking in the browser for the liveness ring: MediaPipe's Face
// Landmarker (Apache 2.0), loaded at run time from VerifNer's CDN, never
// bundled, so the SDK keeps no dependency and integrators who turn liveness
// off never download it. About 6 MB over the network (WebAssembly engine and
// model), fetched while the person photographs their document. If anything
// fails (an old phone, a strict Content Security Policy, a slow network) the
// loader resolves null and the flow paces the head turns with a timer.

import { turnOf, type HeadReading } from './headpose.js';

/** The engine and model, pinned: @mediapipe/tasks-vision 1.5.0 and face_landmarker float16 v1, as the CDN serves them. */
export const DEFAULT_HEAD_MODEL_URL = 'https://cdn.verifner.com/mediapipe/1.5.0/';

export interface HeadTracker {
  /** Faces and the turn of the only one in `frame`, a small canvas of the camera's visible stage. */
  read(frame: HTMLCanvasElement, now: number): HeadReading;
}

// The parts of @mediapipe/tasks-vision this file uses.
interface Landmarker {
  detectForVideo(frame: HTMLCanvasElement, timestamp: number): { faceLandmarks?: { x: number; y: number }[][] };
}
interface Vision {
  FilesetResolver: { forVisionTasks(path: string): Promise<unknown> };
  FaceLandmarker: { createFromOptions(files: unknown, options: unknown): Promise<Landmarker> };
}

const loads = new Map<string, Promise<HeadTracker | null>>();

/** Starts loading once per URL (call it early, it only downloads and compiles); resolves null when it cannot. */
export function loadHeadTracker(url: string): Promise<HeadTracker | null> {
  const base = url.endsWith('/') ? url : `${url}/`;
  let p = loads.get(base);
  if (!p) {
    p = open(base).catch(() => {
      // A failed load may be the network: the next selfie tries again.
      loads.delete(base);
      return null;
    });
    loads.set(base, p);
  }
  return p;
}

async function open(base: string): Promise<HeadTracker> {
  if (typeof WebAssembly === 'undefined') throw new Error('no WebAssembly');
  const vision = (await import(/* @vite-ignore */ `${base}vision_bundle.mjs`)) as Vision;
  const files = await vision.FilesetResolver.forVisionTasks(`${base}wasm`);
  const options = (delegate: 'GPU' | 'CPU') => ({
    baseOptions: { modelAssetPath: `${base}face_landmarker.task`, delegate },
    runningMode: 'VIDEO',
    // Two, so a second face in view is seen and the ring waits.
    numFaces: 2,
  });
  let landmarker: Landmarker;
  try {
    landmarker = await vision.FaceLandmarker.createFromOptions(files, options('GPU'));
  } catch {
    // No usable WebGL: the CPU runs it too, more slowly.
    landmarker = await vision.FaceLandmarker.createFromOptions(files, options('CPU'));
  }
  let last = 0;
  return {
    read(frame, now) {
      // Timestamps must grow, even when two frames land in the same millisecond.
      const t = Math.max(Math.round(now), last + 1);
      last = t;
      const found = landmarker.detectForVideo(frame, t).faceLandmarks ?? [];
      const only = found.length === 1 ? found[0]! : null;
      return { faces: found.length, turn: only ? turnOf(only, frame.width, frame.height) : null };
    },
  };
}
