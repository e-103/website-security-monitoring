# IR-001: Brute-force sign-in attempts were invisible after the fact

| Field | Value |
|---|---|
| Date | 2026-12-14 |
| Detected by | Security review and log analysis of the admin sign-in flow |
| Severity | Medium |
| Status | **Part 1 fixed and deployed to production.** Part 2 (per-account lockout, MFA) open |
| Type | **Controlled exercise** on my own site (no real attacker) |
| Process | NIST SP 800-61 incident response phases: detection and analysis, investigation, containment and remediation, recovery, lessons learned |

## Detection and analysis
A security review and log analysis of the admin sign-in found two weaknesses:

1. **No record of attacks.** Failed sign-ins were not saved anywhere. Cloudflare Pages only streams
   logs live, so password guessing that happened while nobody was watching left no trace.
2. **Rate limit is per IP address only.** The site allows 8 sign-in attempts per 15 minutes from one
   IP. An attacker who rotates IP addresses (for example, a botnet) can keep guessing.

## Investigation
I reproduced the attack in a controlled way, then analyzed the logs to confirm what was and wasn't recorded:

1. **Local test server:** entered a wrong password 3 times, then signed in correctly, and checked
   that every attempt was stored and visible in the new admin **Security** tab.
2. **Production (live site):** after deploying the fix, entered wrong passwords repeatedly on the live
   `/admin` page until the rate limiter blocked further attempts.

## Investigation timeline (CT)
| Time | Event |
|---|---|
| 12:18:07 | Local test: failed sign-in #1 (HTTP 401), stored as `login_failed` |
| 12:18:09 | Local test: failed sign-in #2 (HTTP 401), stored as `login_failed` |
| 12:18:12 | Local test: failed sign-in #3 (HTTP 401), stored as `login_failed` |
| 12:22:42 | Local test: owner signed in (HTTP 200); all 4 events visible in the Security tab |
| 12:53 | Fix submitted as pull request #1, reviewed, and merged into `main` |
| 13:12 | Deployed to production with GitHub Actions (Deploy site run #7, passed) |
| 13:12:53 | Production check: signed-out request to `/api/admin/security-events` returned HTTP 401 and was stored as `auth_denied` |
| 13:14:48 to 13:15:03 | Production: 8 failed sign-ins (HTTP 401) in 15 seconds while the owner password was forgotten, each stored as `login_failed` |
| 13:17:00 | Production: the next attempt was blocked by the rate limiter (HTTP 429), stored as `rate_limited` |
| 13:19 | Owner password reset through Cloudflare (the site has no in-app reset by design); new password hashed locally, all owner sessions signed out |
| 13:20:57 and 13:21:08 | Production: attempts after the reset were still blocked (HTTP 429), because the limit is checked before the password. Screenshot taken |
| 15:29:17 | Production: after the lockout expired, owner signed in successfully (`login_success`) |
| 16:43 | Production events exported from the live database as evidence (IPs masked) |

## Root cause analysis
- **No stored security log:** Pages Functions provide real-time logs only, and the site saved nothing itself.
- **Rate-limit key is `login:<ip>`:** there is no per-account counter, so rotating IPs avoids the limit.

## Containment and remediation
- **Part 1 (done, in production since 13:12 CT):** a `security_events` table plus one logging hook in
  the API router. It stores every failed and successful sign-in, denied request (401/403), rate-limit
  block (429), bad payment webhook, and server error (5xx). The owner reviews them in an owner-only
  **Security** tab. Events are kept 30 days. Passwords, cookies, and customer data are never logged.
- **Part 2 (open):** per-account lockout and multi-factor authentication (TOTP) for the owner.

## Recovery and verification
| Check | Environment | Result | Evidence |
|---|---|---|---|
| Failed and successful sign-ins are stored and shown in the Security tab | Local | ✅ 4 of 4 recorded | `screenshots/ir001-local-terminal.png`, `screenshots/ir001-local-security-tab.png`, `evidence/logs/ir001-local-security-events.md` |
| Rate limiter blocks repeated sign-ins | Production | ✅ HTTP 429 shown | `screenshots/ir001-prod-rate-limited.png` |
| Production sign-in attempts and the 429 blocks are stored in `security_events` | Production | ✅ 14 of 14 events recorded (9 failed, 3 blocked, 1 success, 1 denied) | `evidence/logs/ir001-prod-security-events.md` |

## Lessons learned
- Having a rate limit is not the same as knowing you are being attacked. Detection needs stored logs.
- Check where a platform's logs actually go. Serverless platforms often keep none by default.
- A forgotten admin password is a real risk. It was recovered safely through the cloud account, without any in-app reset link an attacker could abuse. Admin passwords belong in a password manager.
