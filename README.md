# @verifner/web

[![npm](https://img.shields.io/npm/v/@verifner/web)](https://www.npmjs.com/package/@verifner/web)
[![CI](https://github.com/VerifNer/web-sdk/actions/workflows/ci.yml/badge.svg)](https://github.com/VerifNer/web-sdk/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

**English** · [Français](./README.fr.md)

Guided identity capture in the browser for the VerifNer verification API:
document front (and back for a card), selfie and a head-turn liveness
challenge, quality checks while the camera is open, compression for slow
connections, upload with a short-lived client token. No framework, no
dependencies, one file.

The full guide is at [docs.verifner.com/guides/web-sdk](https://docs.verifner.com/guides/web-sdk).
The mobile counterparts are [`@verifner/react-native`](https://github.com/VerifNer/react-native-sdk),
[`verifner_flutter`](https://github.com/VerifNer/flutter-sdk) and the
[Swift SDK](https://github.com/VerifNer/swift-sdk).

## How it works

Three parties, and one rule: **the secret key stays on your server**.

1. Your **server** calls `POST /v1/sessions` with the secret key and gets
   `{ id, client_token }` (15 minutes by default, single use).
2. Your **page** mounts the SDK with those two values. The SDK guides the
   person, checks the photos and uploads them to
   `POST /v1/sessions/:id/verify`, then calls `onComplete`.
3. Your **server** reads the verdict from the webhook or from
   `GET /v1/sessions/:id`.

> **Never decide from the browser.** What the page receives is for display
> only: anyone can change it. The decision is the one your server reads.

Rather not embed anything? The session's `url` opens VerifNer's hosted
capture page, which runs this SDK. A mobile app can open it too and get the
person back with `redirect_url`: see
[Mobile app: the capture link](https://docs.verifner.com/en/guides/app-link).

## Quick start

    <script src="https://cdn.verifner.com/web/0.8/verifner.iife.js"></script>
    <div id="kyc"></div>
    <script>
      VerifNer.create({
        sessionId, clientToken, apiUrl: 'https://api.verifner.com',
        lang: 'fr',                 // or 'en'; the welcome screen also has a switch
        documentType: 'cni',        // omit to let the person choose
        // country: 'SEN',          // the issuing country picked at first (alpha-3 or alpha-2; default NER)
        // countries: ['NER', 'SEN', 'CIV'],   // the countries offered (default: every country); one alone hides the picker
        // flags: false,            // the country code in a disc instead of the round flags from cdn.verifner.com
        layout: 'card',             // or 'fullscreen' for a page of its own
        // font: false,             // inherit your page's font instead of Satoshi
        // showVerdict: true,       // show the person the verdict, without reasons (default: "sent" only)
        // autoCapture: true,       // documents take themselves (default: the person taps a shutter that lights up when the view is right)
        // precheck: false,         // no photo check on the review screen (default: VerifNer's vision model says what to fix)
        // faceModel: false,        // selfie: light and sharpness only, no face detection
        // mrzCheck: false,         // do not read the MRZ in the browser before the shutter lights up
        // liveness: false,         // skip the head-turn challenge (the verdict then goes no further than review)
        // headModel: false,        // pace the head turns with a timer instead of the ring that follows the head
        onComplete: (r) => console.log(r.verdict),
        onError: (e) => console.log(e.code),
      }).mount(document.getElementById('kyc'));
    </script>

Or `npm install @verifner/web`, then `import { create } from '@verifner/web'`.

## Loading

`cdn.verifner.com/web/0.8/` always holds the latest 0.8.x; pin an exact
version, with Subresource Integrity, from `cdn.verifner.com/web/0.8.0/`
(hashes in `cdn.verifner.com/web/index.json`). The same files are on npm and
on jsDelivr. The SDK fetches its font, flags and face detector from
cdn.verifner.com; a Content Security Policy needs it in `font-src`,
`img-src` and `connect-src`, next to `api.verifner.com` in `connect-src`.

## Screens

Welcome (steps, consent, language) → document: the issuing country
(searchable, the region first, names in the flow's language from the browser)
and the documents read for it: every country's passport; identity cards for
Niger (AES card, older paper card), Mali and Burkina Faso (AES card), Senegal
and Côte d'Ivoire (ECOWAS card), Ghana (Ghana Card) and Cameroon (upright
card). Skipped when
`documentType` is `passport`. The list is `src/countries.ts`, kept in step
with [the documents the API reads](https://docs.verifner.com/en/concepts/documents)
→ how to prepare it, with tips and an illustration → camera (the front, then
"turn your card over" and the back for a card) → a checklist to review each
photo → selfie tips → selfie → the head-turn challenge → sending → result.
Text is set in Satoshi, loaded from cdn.verifner.com (`font` changes it).
By default the person sees "verification sent"; `showVerdict: true` shows the
verdict (verified, in review, not confirmed), never its reasons. Your server
decides from the webhook either way.

## Quality checks

Each frame under the guide is scored: Laplacian variance (blur), blown-out
pixel ratio (glare) and mean luma (dark). When the view stays clean and
steady the shutter lights up (or, with `autoCapture: true`, the document
takes itself); the selfie is always taken with the button. Captures are
cropped to the guide, scaled to 1600 px on the long edge and re-encoded to
about 300 KB. Without a camera the file picker takes over, through the same
resize.

## Liveness

After the selfie the person turns their head left and right, in a random
order, while the SDK takes a few small frames. They go up with the selfie and
the API judges them; nothing is decided in the browser and the frames are
never stored. `liveness: false` skips the challenge, and the verdict then
goes no further than `review`.

A ring of ticks around the oval follows the head: the side asked fills as the
person turns and goes green once the turn is held, then the other side. There
is no timer to race, so the eyes stay on the screen; a hint appears when the
turn is too small or goes the wrong way. The head is tracked in the browser by
MediaPipe's Face Landmarker (Google, Apache 2.0), loaded at run time, never
bundled: about 6 MB (WebAssembly engine and model) fetched from
cdn.verifner.com while the person photographs their document, with the
library's usage reporting to Google removed. Set `headModel` to a folder of
your own holding `vision_bundle.mjs`, `wasm/` and `face_landmarker.task`, or
`false` to skip it. Without it, or when it cannot load in time, an arrow and
a timer pace the turns, as before.

With a Content Security Policy, the ring needs `https://cdn.verifner.com` in
`script-src` and `connect-src`, and `'wasm-unsafe-eval'` in `script-src`;
without them the timer takes over.

## Face detection

The selfie guide finds the face with a TypeScript port of pico.js and its
`facefinder` cascade, both by Nenad Markus under the MIT licence
(https://github.com/nenadmarkus/picojs). The cascade (about 240 KB) is served
from cdn.verifner.com; set `faceModel` to host it yourself, or `false` to
turn the face checks off.

## MRZ reading

On a passport's photo page and a card's back the camera reads the MRZ in the
browser (`src/mrz.ts`, a small network of about 30 KB embedded in the
bundle): the shutter lights up once every check digit passes, and a shot
where they do not gets a warning on the review screen. Nothing is sent; the
API reads the MRZ again. [`tools/mrz/`](./tools/mrz) trains the network,
never on real people's documents. `mrzCheck: false` turns it off.

## Develop

    npm install
    npm run typecheck
    npm test                 # node:test, no browser needed
    npm run build            # dist/verifner.js, dist/verifner.iife.js, dist/types
    VERIFNER_API_KEY=vn_test_… npm run example   # http://localhost:3000, against a VerifNer API

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the rules and the release steps.

## Licence

[MIT](./LICENSE). The face cascade in `test/fixtures/facefinder` is pico's,
MIT as well.
