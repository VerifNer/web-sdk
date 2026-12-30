import { test } from 'node:test';
import assert from 'node:assert/strict';
import { precheck, precheckMessage } from '../src/precheck.js';
import { t } from '../src/i18n.js';

test('each issue has its message, the wrong side depending on the side asked', () => {
  assert.equal(t('fr', precheckMessage('wrong_side', 'front')), 'On dirait le verso : le recto est le côté avec votre photo');
  assert.equal(t('fr', precheckMessage('wrong_side', 'back')), 'On dirait le recto : le verso est le côté avec les lignes de caractères');
  for (const i of ['not_a_document', 'cut_off', 'obstructed', 'glare', 'illegible'] as const) assert.ok(t('en', precheckMessage(i, 'front')).length > 10);
});

test('the call: the session token, the side, and silence whenever there is no clear answer', async () => {
  let seen: Request | null = null;
  const reply = (body: unknown, status = 200) =>
    (async (u: RequestInfo | URL, init?: RequestInit) => {
      seen = new Request(u, init);
      return new Response(JSON.stringify(body), { status });
    }) as typeof fetch;
  const p = { api: 'https://api.test', sessionId: 'ses_1', token: 'vn_ct_x', image: new Blob([new Uint8Array([0xff, 0xd8])], { type: 'image/jpeg' }), document: 'cni', side: 'back' as const };
  assert.equal(await precheck({ ...p, fetch: reply({ issue: 'glare', checked: true }) }), 'glare');
  assert.equal(seen!.url, 'https://api.test/v1/sessions/ses_1/precheck?document=cni&side=back');
  assert.equal(seen!.headers.get('authorization'), 'Bearer vn_ct_x');
  assert.ok((await seen!.formData()).get('image') instanceof Blob);
  assert.equal(await precheck({ ...p, fetch: reply({ issue: null, checked: true }) }), 'ok');
  assert.equal(await precheck({ ...p, fetch: reply({ issue: null, checked: false }) }), null, 'not checked is not ok');
  assert.equal(await precheck({ ...p, fetch: reply({ issue: 'weird', checked: true }) }), null);
  assert.equal(await precheck({ ...p, fetch: reply({}, 500) }), null);
  assert.equal(await precheck({ ...p, fetch: (async () => Promise.reject(new TypeError('offline'))) as typeof fetch }), null);
});
