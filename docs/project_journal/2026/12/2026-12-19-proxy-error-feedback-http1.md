---
id: 20261219-http1
title: Proxy Error Feedback
status: completed
created: 2026-12-19
updated: 2026-12-19
branch: wip/proxy-error-feedback-release
pr:
supersedes: []
superseded_by:
---

# Proxy Error Feedback

## Summary
- Replaced the bare HTTP 0 playback failure with actionable feedback based on available evidence.
- Shared proxy error classification across the fetch and hydrated-player paths, including the distinction between region restrictions and viewing entitlements.

## Current State
- HTTP 0 remains a transport failure with an unconfirmed cause. Its playback message distinguishes missing local authorization, a recorded expiry, a saved key of unknown validity, and unreadable local storage.
- Explicit server messages about a missing or rejected token produce authorization guidance. A generic HTTP/API 401 or 403 does not establish that a Bilibili access key is invalid.
- Region-restriction messages take precedence over entitlement wording. Error code `-10403` alone no longer establishes a paid-viewing restriction.
- Diagnostics and retry descriptions retain the original server message; HTTP 0 descriptions now explain that the response cannot be read.
- Added user troubleshooting guidance and a focused regression script to the normal check command.
- Prepared userscript version `8.11.1` using the existing stable-tag release workflow.

## Next Steps
- Verify the updated status panel in the affected browser separately; no media playback test was started during this change.

## Evidence
- `pnpm run check` passed after integration with current `dev`, using Node v25.8.2 and pnpm 10.15.0: type checking, async requests, subtitle handling, diagnostic redaction, proxy-error regression cases, comments, XHR compatibility, the existing CDN regression suite, and userscript build.
- The regression covers missing/expired/present/unreadable authorization states; explicit token errors; generic 401/403; the observed Conan region error; genuine entitlement wording; timeout and parse failures; and messages that mention valid authorization alongside a region or VIP restriction.
- See [Atri HTTP Zero Diagnosis](2026-12-19-atri-http-zero-http0.md) for the live proxy investigation. No access key values are included in tracked changes.
