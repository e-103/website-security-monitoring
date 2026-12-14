# IR-001 log: Security events on the live site

| | |
|---|---|
| **Environment** | **Production** (live site, `/admin` sign-in) |
| **Time range** | 12/14/2026 13:12:53 CT → 12/14/2026 15:29:17 CT |
| **Events** | 14 |
| **Source** | Cloudflare D1 `security_events` table, database `yumyum-db` |
| **Exported** | 12/14/2026 16:43:37 CT by `tools/export-events` |
| **Privacy** | Public IP addresses masked (last parts replaced with `x`). No passwords, cookies, tokens, or customer data are ever logged. |

## Why this log exists

IR-001 found that failed sign-ins left no record once nobody was watching the live log stream.
After the fix was deployed (13:12 CT), this export pulls the stored events straight from the
production database to prove the live site now records sign-in attacks, including the rate-limit
block shown in `screenshots/ir001-prod-rate-limited.png`.

## What to look for

- **#1 (13:12:53):** `auth_denied` 401. A signed-out check of the new admin route right after deploy, proving it was live and protected.
- **#2 to #9 (13:14:48 to 13:15:03):** 8 failed sign-ins (`login_failed`, 401) in 15 seconds while the owner password was forgotten. 8 is exactly the limit allowed per 15 minutes from one IP.
- **#10 (13:17:00):** the next attempt was blocked with **HTTP 429** (`rate_limited`, high severity). The limiter worked and the block was stored.
- **#11 and #12 (13:20:57, 13:21:08):** attempts made after the 13:19 password reset were still blocked. The limit is checked **before** the password, so a correct password can't get through during a lockout. #12 matches the screenshot.
- **#13 and #14 (15:29):** after the lockout expired, one failed attempt, then a successful owner sign-in (`login_success`, role `owner`).
- **IP column:** every address is the same masked IPv6 prefix (my own connection). The full address is never published.

## Summary

| Severity | Event type | Count |
|---|---|---|
| low | `auth_denied` | 1 |
| medium | `login_failed` | 9 |
| high | `rate_limited` | 3 |
| info | `login_success` | 1 |

## Events (oldest first)

| # | Time | Severity | Event | HTTP status | Request | Role | IP | Detail |
|---|---|---|---|---|---|---|---|---|
| 1 | 12/14/2026 13:12:53 CT | low | `auth_denied` | 401 | `GET /api/admin/security-events` | - | 2603:8083:x:x (masked) | unauthorized |
| 2 | 12/14/2026 13:14:48 CT | medium | `login_failed` | 401 | `POST /api/admin/login` | - | 2603:8083:x:x (masked) | bad_login |
| 3 | 12/14/2026 13:14:49 CT | medium | `login_failed` | 401 | `POST /api/admin/login` | - | 2603:8083:x:x (masked) | bad_login |
| 4 | 12/14/2026 13:14:49 CT | medium | `login_failed` | 401 | `POST /api/admin/login` | - | 2603:8083:x:x (masked) | bad_login |
| 5 | 12/14/2026 13:14:50 CT | medium | `login_failed` | 401 | `POST /api/admin/login` | - | 2603:8083:x:x (masked) | bad_login |
| 6 | 12/14/2026 13:14:50 CT | medium | `login_failed` | 401 | `POST /api/admin/login` | - | 2603:8083:x:x (masked) | bad_login |
| 7 | 12/14/2026 13:14:54 CT | medium | `login_failed` | 401 | `POST /api/admin/login` | - | 2603:8083:x:x (masked) | bad_login |
| 8 | 12/14/2026 13:15:02 CT | medium | `login_failed` | 401 | `POST /api/admin/login` | - | 2603:8083:x:x (masked) | bad_login |
| 9 | 12/14/2026 13:15:03 CT | medium | `login_failed` | 401 | `POST /api/admin/login` | - | 2603:8083:x:x (masked) | bad_login |
| 10 | 12/14/2026 13:17:00 CT | high | `rate_limited` | 429 | `POST /api/admin/login` | - | 2603:8083:x:x (masked) | rate_limited |
| 11 | 12/14/2026 13:20:57 CT | high | `rate_limited` | 429 | `POST /api/admin/login` | - | 2603:8083:x:x (masked) | rate_limited |
| 12 | 12/14/2026 13:21:08 CT | high | `rate_limited` | 429 | `POST /api/admin/login` | - | 2603:8083:x:x (masked) | rate_limited |
| 13 | 12/14/2026 15:29:15 CT | medium | `login_failed` | 401 | `POST /api/admin/login` | - | 2603:8083:x:x (masked) | bad_login |
| 14 | 12/14/2026 15:29:17 CT | info | `login_success` | 200 | `POST /api/admin/login` | owner | 2603:8083:x:x (masked) | - |

## Result

✅ Pass: on the live site, every failed sign-in, the rate-limit blocks, and the later successful
sign-in were all stored in `security_events` with time, outcome, and (masked) source. No passwords
or other secrets appear in the log.

## Raw log lines (as printed by the server)

Each line is the exact JSON the site writes to the Cloudflare log stream, with the IP masked.

```json
{"security_event":{"ts":1797275573439,"type":"auth_denied","severity":"low","ip":"2603:8083:x:x (masked)","method":"GET","path":"/api/admin/security-events","status":401,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Claude/19.9903.1 Chrome/156.0.8078.129 Safari/537.36","detail":"unauthorized"}}
{"security_event":{"ts":1797275688575,"type":"login_failed","severity":"medium","ip":"2603:8083:x:x (masked)","method":"POST","path":"/api/admin/login","status":401,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"bad_login"}}
{"security_event":{"ts":1797275689218,"type":"login_failed","severity":"medium","ip":"2603:8083:x:x (masked)","method":"POST","path":"/api/admin/login","status":401,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"bad_login"}}
{"security_event":{"ts":1797275689725,"type":"login_failed","severity":"medium","ip":"2603:8083:x:x (masked)","method":"POST","path":"/api/admin/login","status":401,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"bad_login"}}
{"security_event":{"ts":1797275690034,"type":"login_failed","severity":"medium","ip":"2603:8083:x:x (masked)","method":"POST","path":"/api/admin/login","status":401,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"bad_login"}}
{"security_event":{"ts":1797275690239,"type":"login_failed","severity":"medium","ip":"2603:8083:x:x (masked)","method":"POST","path":"/api/admin/login","status":401,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"bad_login"}}
{"security_event":{"ts":1797275694964,"type":"login_failed","severity":"medium","ip":"2603:8083:x:x (masked)","method":"POST","path":"/api/admin/login","status":401,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"bad_login"}}
{"security_event":{"ts":1797275702029,"type":"login_failed","severity":"medium","ip":"2603:8083:x:x (masked)","method":"POST","path":"/api/admin/login","status":401,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"bad_login"}}
{"security_event":{"ts":1797275703858,"type":"login_failed","severity":"medium","ip":"2603:8083:x:x (masked)","method":"POST","path":"/api/admin/login","status":401,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"bad_login"}}
{"security_event":{"ts":1797275820707,"type":"rate_limited","severity":"high","ip":"2603:8083:x:x (masked)","method":"POST","path":"/api/admin/login","status":429,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"rate_limited"}}
{"security_event":{"ts":1797276057676,"type":"rate_limited","severity":"high","ip":"2603:8083:x:x (masked)","method":"POST","path":"/api/admin/login","status":429,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"rate_limited"}}
{"security_event":{"ts":1797276068577,"type":"rate_limited","severity":"high","ip":"2603:8083:x:x (masked)","method":"POST","path":"/api/admin/login","status":429,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"rate_limited"}}
{"security_event":{"ts":1797283755698,"type":"login_failed","severity":"medium","ip":"2603:8083:x:x (masked)","method":"POST","path":"/api/admin/login","status":401,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"bad_login"}}
{"security_event":{"ts":1797283757975,"type":"login_success","severity":"info","ip":"2603:8083:x:x (masked)","method":"POST","path":"/api/admin/login","status":200,"role":"owner","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":""}}
```
