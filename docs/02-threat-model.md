# 2. Threat model

Method: simple STRIDE-style review. Scope: the ordering site, its API, its admin panel, and its
payment webhooks. Likelihood and impact use Low / Medium / High.

## What is worth protecting

1. **Admin access:** an attacker could change prices or hours, cancel orders, or lock the owner out
2. **Customer data:** names, phone numbers, optional emails on orders
3. **Order integrity:** paying less than the real price, or faking a "paid" status
4. **API keys:** payment and email provider keys
5. **Availability:** the site taking orders during business hours

## Threats and controls

| # | Threat | Likelihood | Impact | Control in place | Gap / next step |
|---|---|---|---|---|---|
| T1 | Password guessing on `/admin` | High (bots do this to every site) | High | PBKDF2 hashing; 8 attempts / 15 min **per IP**; now logged + alerted | Limit is per IP only, so a botnet can rotate IPs → add per-account lockout and MFA (IR-001) |
| T2 | Shared passwords: can't tell which staff member did what | Medium | Medium | Separate owner and staff roles | Individual accounts (roadmap) |
| T3 | Stolen session cookie | Low | High | `HttpOnly`, `Secure`, `SameSite=Strict`; token stored hashed; CSP blocks injected scripts | Shorten the 30-day staff session |
| T4 | Price tampering in the browser | High (trivial) | Medium | Server-side pricing; tested (doc 04) | None |
| T5 | Calling admin API without signing in | High | High | Server-side role check on every route; tested → 401 (doc 04) | None |
| T6 | Cross-site request forgery | Low | High | SameSite cookies + same-origin check + JSON-only bodies | None |
| T7 | Cross-site scripting via order notes or names | Medium | High | All text rendered with `textContent`; strict CSP; automated test bans unsafe HTML | None |
| T8 | SQL injection | Medium | High | All queries use bound parameters; automated test enforces it | None |
| T9 | Forged "payment succeeded" webhook | Low | High | HMAC signature check, constant-time compare, 5-minute replay window; now logged + alerted | None |
| T10 | API key leak | Medium | High | Keys only in Cloudflare secrets; `.gitignore`; secret scanning; test fails build if a key appears in code (doc 03) | Enable GitHub push protection |
| T11 | Scanners probing for `.env`, `.git`, `wp-login.php` | High | Low | Files don't exist; probes now logged; `PATH_SCANNING` alert | None |
| T12 | Attacker deleting evidence | Low | Medium | `security_events` is append-only (no app route edits/deletes rows) | Export copies off-platform (log-watcher) |
| T13 | Logs leaking customer data | Medium | Medium | Logs exclude bodies, cookies, query strings (order tokens), and customer details; tested | Mask IPs before publishing reports |
