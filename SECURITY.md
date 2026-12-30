# Security policy

This SDK handles identity documents and faces. Please report a vulnerability
privately, never in a public issue, pull request or discussion.

- E-mail [contact@verifner.com](mailto:contact@verifner.com) with the subject
  « Security: web-sdk », or use GitHub's private vulnerability reporting on
  this repository when it is enabled.
- Describe the issue, the affected version and how to reproduce it. Do not
  send real identity documents, faces, keys or client tokens: a test key and
  synthetic images are enough.

We acknowledge reports within three working days and keep you informed until
a fix is released. Only the latest published minor version receives security
fixes.

## What the SDK holds

- A session id and its client token, never a secret key: the token opens one
  session for one successful upload, and expires with it.
- The photos, the selfie and the liveness frames, in memory only, until they
  are uploaded to the API given as `apiUrl`. Nothing is written to storage
  by the SDK.
- It loads its font, flags and face detector from cdn.verifner.com unless
  the options point elsewhere or turn them off.
