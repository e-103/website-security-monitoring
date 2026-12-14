# 5. Security event logging

## What gets logged

| Event type | Trigger | Severity |
|---|---|---|
| `login_success` | `POST /api/admin/login` → 200 (records role: owner/staff) | info |
| `login_failed` | `POST /api/admin/login` → 401 | medium |
| `password_changed` | `POST /api/admin/password` → 200 | high |
| `rate_limited` | any 429 | high |
| `auth_denied` | any other 401 (not signed in) | low |
| `forbidden` | any 403 (signed in, wrong role, or wrong current password) | medium |
| `bad_webhook_signature` | 400 on `/api/webhooks/*` | high |
| `server_error` | any 5xx (records the error message) | high |
| `not_found` | 404 on `/api/*` (often vulnerability scanners) | info |

Normal traffic (menu loads, successful orders, customer form typos) is **not** logged as a
security event. Logging everything creates noise that hides real attacks.

## Where it goes

1. **Live:** one JSON line per event via `console.log`, visible in `wrangler pages deployment tail`
   and in the Cloudflare dashboard's real-time logs.
2. **Stored:** the `security_events` table in D1, kept **30 days**, shown in the admin **Security**
   tab (owner only): counts by type, most-denied IPs, and the latest 200 events.
3. **Off-platform copy:** `log-watcher` saves the live stream to local files.

## Schema

```sql
CREATE TABLE security_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,            -- unix ms
  type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info','low','medium','high')),
  ip TEXT, method TEXT, path TEXT, status INTEGER,
  role TEXT, user_agent TEXT, detail TEXT
);
```

## Design decisions

| Decision | Why |
|---|---|
| Log in one place (the API router) instead of in every route | Every route is covered automatically, including future ones |
| Write in the background (`waitUntil`) | Logging never slows down a customer's request |
| Logging failures are swallowed | A database hiccup must never take the ordering site down |
| **No query strings** in logged paths | Customer order-status links carry a private token in `?t=` |
| No request bodies, cookies, passwords, or customer details | Logs are often less protected than the main database |
| Control characters stripped, fields length-capped | Prevents log injection (fake log lines) and oversized rows |
| Append-only: no route edits or deletes events | Evidence integrity; only the 30-day retention job removes old rows |
| Admin tab renders with `textContent` only | Logged paths and user agents come from attackers; rendering them as HTML would be stored XSS |

## Tests

`tests/securitylog.test.js` in the website repo checks:

- event classification
- query-string and token stripping
- that logging failures never throw
- that a denied admin request is both refused (401) and recorded
