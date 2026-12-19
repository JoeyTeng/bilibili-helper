---
id: 20261219-http0
title: Atri HTTP Zero Diagnosis
status: completed
created: 2026-12-19
updated: 2026-12-19
branch: dev
pr:
supersedes: []
superseded_by:
---

# Atri HTTP Zero Diagnosis

## Summary
- Investigated repeated HTTP 0 reports using the latest Japanese-audio Detective Conan episode, `ep9044340` (episode 1284).
- The anonymous atri.ink error response omits CORS permission, hiding its actual API error from page requests.
- An authorized request needs `area=cn` for this episode; the same key without an area was rejected for region restrictions.

## Current State
- Authorized local diagnostics read an existing access key from this repository's ignored `auth.txt`.
- Verified the saved content matches the source, permissions are `0600`, and Git ignores `auth.txt`. No token values are recorded here.
- `scripts/debug-bangumi.mjs --access-key-file auth.txt` already supports this local file. Saving it does not authorize the userscript in a browser automatically.
- Existing mainland proxy configuration (`server_custom_cn`) adds `area=cn`; putting atri.ink only in the preferred proxy field does not add that parameter.
- The existing proxy error mapper classifies every `-10403` response as an entitlement error. The observed message was a region rejection, so that classification can produce a misleading account-permission message.

## Next Steps
- In the affected browser, complete script account authorization and configure `https://atri.ink` as a mainland proxy.
- Verify actual playback separately. Only metadata requests were tested; no media playback test was started.

## Evidence
- The credential source and saved copy were checked locally; private deployment paths and credential values are excluded from this report.
- Three controlled requests used the same episode and proxy host; authenticated requests sent only the authorized access key to atri.ink and did not follow redirects.

| Request | HTTP | API result | CORS permission | Playback metadata |
| --- | --- | --- | --- | --- |
| Anonymous | 200 | `401`, `access_key required` | Missing | No streams; browser XHR reproduced `status: 0` |
| Access key, no area | 200 | `-10403`, region unavailable | Explicit Bilibili origin, credentials allowed | No streams |
| Same access key, `area=cn` | 200 | `0`, success | Explicit Bilibili origin, credentials allowed | 15 video streams, 3 audio streams, `is_preview=0`, duration 1,482,644 ms |

- No source code, browser proxy settings, or bot deployment state was changed during diagnosis.
