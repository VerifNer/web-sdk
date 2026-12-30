// Multipart upload with progress and retries. A 4xx is final (the user must
// act); a dropped connection or a 5xx is retried a few times; a 503 (the
// service is busy, the session is still open) is waited out longer, since
// waiting is all there is to do.
export interface UploadResult {
  status: number;
  body: unknown;
}

export type RetryReason = 'network' | 'busy';

export interface UploadOptions {
  url: string;
  token: string;
  files: Record<string, Blob>;
  /** Text fields sent next to the files (the liveness burst as JSON). */
  fields?: Record<string, string>;
  onProgress?: (fraction: number) => void;
  onRetry?: (attempt: number, reason: RetryReason) => void;
  attempts?: number;
  timeoutMs?: number;
  /** For tests: replaces the wait between tries. */
  sleep?: (ms: number) => Promise<void>;
}

/** Tries after a dropped connection or a 5xx other than 503. */
export const NETWORK_ATTEMPTS = 3;
/** Tries while the API answers 503 busy: about 30 s of waiting in all. */
export const BUSY_ATTEMPTS = 6;
/** The API's Retry-After, which a cross-origin page cannot read. */
export const BUSY_WAIT_MS = 5000;

/**
 * What to do after try `attempt` (1-based) ended with `status`, or null for
 * a network error: return the response, or wait `waitMs` and try again.
 */
export function nextStep(status: number | null, attempt: number, networkAttempts = NETWORK_ATTEMPTS): { retry: false } | { retry: true; reason: RetryReason; waitMs: number } {
  if (status !== null && status < 500) return { retry: false };
  if (status === 503) {
    // Spread the clients that were refused together, so they do not all come back at once.
    return attempt < BUSY_ATTEMPTS ? { retry: true, reason: 'busy', waitMs: BUSY_WAIT_MS * (0.8 + Math.random() * 0.4) } : { retry: false };
  }
  return attempt < networkAttempts ? { retry: true, reason: 'network', waitMs: 1000 * 2 ** (attempt - 1) } : { retry: false };
}

export async function upload(o: UploadOptions): Promise<UploadResult> {
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((res) => setTimeout(res, ms)));
  for (let i = 1; ; i++) {
    let r: UploadResult | null = null;
    let err: unknown = null;
    try {
      r = await once(o);
    } catch (e) {
      err = e;
    }
    const step = nextStep(r ? r.status : null, i, o.attempts ?? NETWORK_ATTEMPTS);
    if (!step.retry) {
      // A final 5xx is handed back so the caller can tell "busy" from "broken"; a network error is thrown.
      if (r) return r;
      throw err instanceof Error ? err : new Error('upload failed');
    }
    o.onRetry?.(i, step.reason);
    await sleep(step.waitMs);
  }
}

function once(o: UploadOptions): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    for (const [k, b] of Object.entries(o.files)) form.append(k, b, `${k}.jpg`);
    for (const [k, v] of Object.entries(o.fields ?? {})) form.append(k, v);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', o.url);
    xhr.timeout = o.timeoutMs ?? 60_000;
    xhr.responseType = 'json';
    xhr.setRequestHeader('authorization', `Bearer ${o.token}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) o.onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.response });
    xhr.onerror = () => reject(new Error('network'));
    xhr.ontimeout = () => reject(new Error('timeout'));
    xhr.send(form);
  });
}
