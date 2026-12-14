# IR-001 log: Failed sign-ins recorded on the local test server

| | |
|---|---|
| **Environment** | Local development server (localhost:8788), test data only |
| **Time range** | 12/14/2026 12:18:07 CT → 12/14/2026 12:22:42 CT |
| **Events** | 4 |
| **Source** | `security_events` table in the local test database (Cloudflare D1, local mode) |
| **Exported** | 12/14/2026 13:26:11 CT by `tools/export-events` |
| **Privacy** | Public IP addresses masked (last parts replaced with `x`). No passwords, cookies, tokens, or customer data are ever logged. |

## Why this log exists

Before this change, failed sign-ins were only visible while someone watched the live log stream, so attacks left no record (see IR-001). This log proves that after the change, each failed and successful sign-in is stored in the security_events table and can be reviewed later.

## What to look for

- Three login_failed events (HTTP 401) a few seconds apart: the simulated password guesses.
- One login_success (HTTP 200) with role owner: the legitimate sign-in afterwards.
- Detail bad_login explains why each attempt failed, without logging the password that was tried.
- IP ::1 is IPv6 for 'this computer', expected when testing locally.
- Matching screenshots: screenshots/ir001-local-terminal.png and screenshots/ir001-local-security-tab.png

## Summary

| Severity | Event type | Count |
|---|---|---|
| medium | `login_failed` | 3 |
| info | `login_success` | 1 |

## Events (oldest first)

| # | Time | Severity | Event | HTTP status | Request | Role | IP | Detail |
|---|---|---|---|---|---|---|---|---|
| 1 | 12/14/2026 12:18:07 CT | medium | `login_failed` | 401 | `POST /api/admin/login` | - | ::1 | bad_login |
| 2 | 12/14/2026 12:18:09 CT | medium | `login_failed` | 401 | `POST /api/admin/login` | - | ::1 | bad_login |
| 3 | 12/14/2026 12:18:12 CT | medium | `login_failed` | 401 | `POST /api/admin/login` | - | ::1 | bad_login |
| 4 | 12/14/2026 12:22:42 CT | info | `login_success` | 200 | `POST /api/admin/login` | owner | ::1 | - |

## Result

✅ Pass: all 4 sign-in attempts were recorded with time, outcome, and source; no secrets appear in the log.

## Raw log lines (as printed by the server)

Each line is the exact JSON the site writes to the Cloudflare log stream, with the IP masked.

```json
{"security_event":{"ts":1797272287551,"type":"login_failed","severity":"medium","ip":"::1","method":"POST","path":"/api/admin/login","status":401,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"bad_login"}}
{"security_event":{"ts":1797272289857,"type":"login_failed","severity":"medium","ip":"::1","method":"POST","path":"/api/admin/login","status":401,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"bad_login"}}
{"security_event":{"ts":1797272292102,"type":"login_failed","severity":"medium","ip":"::1","method":"POST","path":"/api/admin/login","status":401,"role":"","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":"bad_login"}}
{"security_event":{"ts":1797272562532,"type":"login_success","severity":"info","ip":"::1","method":"POST","path":"/api/admin/login","status":200,"role":"owner","user_agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36","detail":""}}
```
