// The photo check on the review screen: the API asks a vision model what is
// wrong with the shot ("it's the back", "a corner is cut off") and the person
// is told before confirming. Advice only: a slow network, an error or no
// answer leaves the screen as it was, and "Confirm" always works.
import type { Key } from './i18n.js';

export type PrecheckIssue = 'not_a_document' | 'wrong_side' | 'cut_off' | 'obstructed' | 'glare' | 'illegible';

const ISSUES: PrecheckIssue[] = ['not_a_document', 'wrong_side', 'cut_off', 'obstructed', 'glare', 'illegible'];

/** Past this the person has likely decided anyway; the answer would only distract. */
export const PRECHECK_TIMEOUT_MS = 7000;

/** The message for an issue; the wrong side reads differently for each side. */
export function precheckMessage(issue: PrecheckIssue, side: 'front' | 'back'): Key {
  if (issue === 'wrong_side') return side === 'front' ? 'pcWrongFront' : 'pcWrongBack';
  const keys: Record<Exclude<PrecheckIssue, 'wrong_side'>, Key> = {
    not_a_document: 'pcNotDocument',
    cut_off: 'pcCutOff',
    obstructed: 'pcObstructed',
    glare: 'pcGlare',
    illegible: 'pcIllegible',
  };
  return keys[issue];
}

/** 'ok', an issue, or null when there is no answer to give. */
export async function precheck(p: { api: string; sessionId: string; token: string; image: Blob; document: string; side: 'front' | 'back'; fetch?: typeof fetch }): Promise<PrecheckIssue | 'ok' | null> {
  const form = new FormData();
  form.append('image', p.image, `${p.side}.jpg`);
  try {
    const r = await (p.fetch ?? fetch)(`${p.api}/v1/sessions/${p.sessionId}/precheck?document=${encodeURIComponent(p.document)}&side=${p.side}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${p.token}` },
      body: form,
      signal: AbortSignal.timeout(PRECHECK_TIMEOUT_MS),
    });
    if (!r.ok) return null;
    const body = (await r.json()) as { issue?: unknown; checked?: unknown };
    if (body.checked !== true) return null;
    if (body.issue === null) return 'ok';
    return ISSUES.includes(body.issue as PrecheckIssue) ? (body.issue as PrecheckIssue) : null;
  } catch {
    return null;
  }
}
