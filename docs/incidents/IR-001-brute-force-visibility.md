# IR-001: Brute-force sign-in attempts were invisible after the fact

| Field | Value |
|---|---|
| Date | 2026-12-14 |
| Detected by | Security review of the sign-in flow |
| Severity | Medium |
| Status | Investigating |
| Type | **Controlled exercise** on my own site (no real attacker) |

## Summary
A review of the admin sign-in found two weaknesses. First, failed sign-ins were not recorded
anywhere permanent: Cloudflare Pages only streams logs live, so an attack that happened while
nobody was watching left no trace. Second, the sign-in rate limit is **per IP address only**,
so an attacker who rotates IPs (a botnet) can keep guessing.

## Exercise plan
1. Start the live log stream: `node watch.mjs --project <name>`.
2. Enter a wrong password on the live `/admin` page 9 times.
3. Expected: 8 × `401`, then `429` (rate limited). `BRUTE_FORCE_LOGIN` and `RATE_LIMIT_TRIGGERED` alerts fire.
4. Close the stream and check Cloudflare. **Before the fix**, nothing is kept.

## Timeline (CT)
| Time | Event |
|---|---|
| 12:18:07 | Failed sign-in #1 (401), recorded as login_failed |
| 12:18:09 | Failed sign-in #2 (401), recorded |
| 12:18:12 | Failed sign-in #3 (401), recorded |
| 12:22:42 | Signed in as owner; events visible in admin Security tab |

## Root cause
- No persistent security log: Pages Functions offer real-time logs only.
- Rate-limit key is `login:<ip>`, with no per-account counter.

## Fix
- **Part 1 (done in code, branch `security-monitoring`):** `security_events` table + router hook
  records every failed sign-in, 401/403/429, bad webhook, and 5xx; owner-only Security tab;
  `log-watcher` alert rules.
- **Part 2 (planned):** per-account lockout and TOTP MFA for the owner.

## Verification

Local test (dev server): 3 failed sign-ins were stored in security_events and shown in the owner-only Security tab after sign-in. Evidence: screenshots/ir001-local-security-tab.png and screenshots/ir001-local-terminal.png. Production test pending deploy.

## Lessons learned
- "We have rate limiting" is not the same as "we know when we're being attacked." Detection needs storage.
- Check where a platform's logs actually go; serverless platforms often don't keep them by default.
