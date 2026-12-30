# Contributing

Thank you for helping. Please read the [code of conduct](./CODE_OF_CONDUCT.md)
first; it applies to every interaction with the project.

## Protect private information

Treat this repository as public. Do not include customer, prospect,
organization, or contact names; email addresses; account, session,
verification or key identifiers; client tokens or API keys; private support
details; private tracker keys; or links to private repositories and internal
tools in issues, pull requests, comments, commits, screenshots, logs, fixtures,
or release notes. Never attach a photo of a real identity document or a real
face, or data read from one: use a synthetic image or the specimen in
`test/fixtures/`. Describe a report anonymously; if a maintainer needs more,
they will ask for it by e-mail.

Security issues follow [SECURITY.md](./SECURITY.md), never a public issue.

## Development workflow

A single TypeScript package, managed with npm. Use the Node.js version in
[`.nvmrc`](./.nvmrc).

```sh
npm install
npm run typecheck
npm test            # node:test; the pure modules, no browser needed
npm run build       # dist/verifner.js, dist/verifner.iife.js, dist/types
```

To try a change in a browser, run the example against a VerifNer API with a
test key: `VERIFNER_API_KEY=vn_test_… npm run example`, then open
http://localhost:3000 (rebuild after each change). It talks to
`https://api.verifner.com`; `VERIFNER_API_URL` points it at another API. Changes to the camera, the quality checks or the
liveness challenge must be tried on a real phone: open the example through a
tunnel (`cloudflared tunnel --url http://localhost:3000`), since a phone's
camera needs https.

Only what `src/index.ts` exports is public; everything else may change in any
release. Adding an export is a promise to keep it: discuss it first.

### The MRZ reader

`src/mrz-model.ts` is generated: retrain with the tools in
[`tools/mrz/`](./tools/mrz) (see its README), never edit it by hand, and
never train on real people's documents.

### Staying in step with the mobile SDKs

The quality thresholds, the copy (`src/i18n.ts`, French is the master) and
the icons are shared with the React Native, Flutter and Swift SDKs, so that a
photo one SDK accepts is one the others accept and the person reads the same
words. When you change one of them, say in the pull request whether the
mobile SDKs need the same change.

### Commit messages

A short first line saying what changes, in plain words, then the why when it
is not obvious.

### Publishing to npm

A pushed `v*` tag is the release. To publish a version:

1. Set `version` in `package.json`.
2. In `CHANGELOG.md`, rename `## [Unreleased]` to `## [<version>] - <date>`,
   start a new empty `## [Unreleased]`, and update the links at the bottom.
   Write for integrators, anonymously.
3. A new minor (0.7, 0.8…) changes the CDN address in both READMEs
   (`cdn.verifner.com/web/<minor>/`).
4. Merge, then tag the merge commit `v<version>` and push the tag.

`.github/workflows/release.yml` checks that the tag matches `package.json` and
that the changelog has a section for it, creates the GitHub Release from that
section, and publishes to npm through trusted publishing, with provenance.
The maintainers then redeploy cdn.verifner.com, which serves every published
version with its SRI hashes, and move VerifNer's documentation and hosted
capture page to the new version.

### Sending a pull request

- Keep it small and focused on one change.
- Make sure the type check, tests and build pass.
- Update both READMEs and the `## [Unreleased]` section of `CHANGELOG.md`
  when the change is visible to integrators.
- Follow the pull request template.
- For a change to the public API, open an issue first.
