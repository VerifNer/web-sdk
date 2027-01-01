# Changelog

Every change an integrator can see, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.8.0] - 2027-01-01

### Added

- Cameroon's identity card (2022) is offered for Cameroon, sent as a `cni`.
  It is the first card held upright: a taller-than-wide frame, its own
  pictures and instructions, and the back's MRZ, which runs up the right edge,
  is read by the in-browser check once turned a quarter, so the shutter lights
  up as it does for other cards. Cameroon joins the countries listed first.

## [0.7.0] - 2027-01-01

### Added

- The head-turn challenge follows the head: a ring of ticks around the oval
  fills on the side asked as the person turns, and goes green once the turn is
  held, with no timer to race and the eyes kept on the screen. The head is
  tracked in the browser by MediaPipe's Face Landmarker (Apache 2.0), about
  6 MB loaded at run time from cdn.verifner.com while the document is
  photographed, its usage reporting removed. Option `headModel` (a folder URL,
  or `false` for the timer). The API judges the frames as before.

### Changed

- Without head tracking (or while it cannot load), each direction of the timed
  challenge lasts 3 s instead of 2.2 s, a frame every 600 ms, and the
  instructions say to turn gently.
- The welcome screen shows an illustration, a document and a face inside the
  capture frame, in place of the VerifNer symbol alone, as the React Native,
  Swift and Flutter SDKs do. A branding logo or initial still replaces it, and
  the symbol stays in « Sécurisé par VerifNer ».

### Fixed

- The selfie opens the front camera. It was asked as a preference next to a
  1920 × 1440 picture, and Chrome on at least one Android phone picked the
  back camera for its larger picture. A camera that says nothing of where it
  faces (a laptop's) is still taken.
- `version` says 0.7.0. It still said 0.5.0 in 0.6.0 and 0.6.1; a test now
  holds it to the package's version.

## [0.6.1] - 2026-12-31

### Fixed

- Text on the accent colour of a custom brand is white or ink, whichever
  contrasts more. A fixed luminance cut put white text on orange, green or
  light blue accents at about 2:1; dark accents, VerifNer's blue included,
  stay white. Same rule as the React Native SDK.

### Changed

- The SDK now lives in its own public repository,
  [VerifNer/web-sdk](https://github.com/VerifNer/web-sdk). Versions up to
  0.6.0 were published from VerifNer's platform repository; the package name,
  the CDN addresses and the API are unchanged.

## [0.6.0] - 2026-12-22

### Added

- The document screen asks for the issuing country (searchable, round flags)
  and offers the documents read for it. Options `country`, `countries` and
  `flags`.
- The MRZ is read in the browser while the camera is open: the shutter lights
  up once every check digit passes, and a shot that does not read gets a
  warning on the review screen. Option `mrzCheck`.
- A head-turn liveness challenge after the selfie, judged by the API. Option
  `liveness` (on by default).

### Changed

- The font, the flags and the face detector load from cdn.verifner.com.
- The photo check raises fewer false alarms: a finger on the margin of a
  passport or paper card is fine, and its advice is worded as a suggestion.

## [0.5.0] - 2026-09-29

### Added

- A photo check on the review screen of each document shot: VerifNer's
  vision model says what to fix. Advice only. Option `precheck`.

## [0.4.0] - 2026-09-29

### Added

- A guided selfie with face detection in the browser.

### Changed

- Capture is manual by default: the shutter lights up when the view is
  clean and steady. `autoCapture: true` keeps the automatic shot.

## [0.3.0] - 2026-09-29

The first version published on npm.

[Unreleased]: https://github.com/VerifNer/web-sdk/compare/v0.8.0...HEAD
[0.8.0]: https://github.com/VerifNer/web-sdk/releases/tag/v0.8.0
[0.7.0]: https://github.com/VerifNer/web-sdk/releases/tag/v0.7.0
[0.6.1]: https://github.com/VerifNer/web-sdk/releases/tag/v0.6.1
[0.6.0]: https://www.npmjs.com/package/@verifner/web/v/0.6.0
[0.5.0]: https://www.npmjs.com/package/@verifner/web/v/0.5.0
[0.4.0]: https://www.npmjs.com/package/@verifner/web/v/0.4.0
[0.3.0]: https://www.npmjs.com/package/@verifner/web/v/0.3.0
