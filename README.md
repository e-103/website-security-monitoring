# Website Security Monitoring

Security monitoring, testing, and documentation for a small-business web app I built and run:
an online ordering site for a family-owned restaurant, hosted on **Cloudflare Pages** with
**Pages Functions** (serverless API) and a **D1** (SQLite) database.

This repo holds the **monitoring tool, security documentation, test evidence, and incident
reports**. The website's source code lives in a separate repository.

> **Safe to be public:** this repo contains no API keys, passwords, account IDs, database IDs,
> customer data, or real visitor IP addresses. Real logs are written to a git-ignored folder,
> and a secret scanner runs on every push. See [SECURITY.md](SECURITY.md).

---

## What this project does

| Area | What I built / did | Where |
|---|---|---|
| **Security event logging** | The site records sign-ins, failed sign-ins, denied requests (401/403), rate limiting (429), forged payment webhooks, and server errors to an append-only database table, and shows them to the owner in an admin **Security** tab | [docs/05-security-logging.md](docs/05-security-logging.md) |
| **Log monitoring (mini-SIEM)** | `log-watcher` streams Cloudflare's live logs, saves them locally (Pages does not keep logs), and raises alerts for brute-force logins, scanning, forged webhooks, and errors | [tools/log-watcher](tools/log-watcher) |
| **Threat model** | Who would attack a restaurant ordering site, what they want, and which control stops them | [docs/02-threat-model.md](docs/02-threat-model.md) |
| **Secrets management** | Verified no API keys are exposed in the browser, the code, or git history; added secret scanning to CI | [docs/03-secrets-management.md](docs/03-secrets-management.md) |
| **Security testing** | "Never trust the client": tested that browser-side tampering cannot change prices or reach admin data | [docs/04-client-side-trust-test.md](docs/04-client-side-trust-test.md) |
| **Incident response** | Runbook plus written incident reports | [docs/06-monitoring-runbook.md](docs/06-monitoring-runbook.md), [docs/incidents](docs/incidents) |

## Architecture

```mermaid
flowchart LR
    V[Visitor / attacker] -->|HTTPS| CF[Cloudflare edge]
    CF --> S[Static pages<br/>HTML, CSS, JS]
    CF --> F[Pages Functions<br/>/api/*]
    F -->|role check, rate limit,<br/>server-side pricing| D1[(D1 database)]
    F -->|security event| SE[(security_events table)]
    SE --> A[Admin 'Security' tab<br/>owner only]
    F -->|console.log JSON| T[Cloudflare live log stream]
    T -->|wrangler tail| W[log-watcher<br/>on my laptop]
    W --> L[(Local log files<br/>git-ignored)]
    W --> AL[Alerts:<br/>brute force, scanning,<br/>forged webhooks, 5xx]
```

More detail: [docs/01-architecture.md](docs/01-architecture.md)

## Quick start: run the monitor

```bash
cd tools/log-watcher
npm test          # unit tests for the detection rules
npm run demo      # replay synthetic attack data, no Cloudflare account needed

# Live (needs `npx wrangler login` once):
node watch.mjs --project <your-pages-project-name>
node report.mjs logs/<YYYY-MM-DD>.ndjson   # Markdown summary for an incident report
```

Demo output (synthetic data, documentation-only IP ranges):

```
ALERT [HIGH] BRUTE_FORCE_LOGIN: 5 failed sign-ins from 203.0.113.50
ALERT [HIGH] RATE_LIMIT_TRIGGERED: 203.0.113.50 was rate limited on POST /api/admin/login
ALERT [LOW] PATH_SCANNING: 15 404s from 192.0.2.77, last: /api/v1
ALERT [HIGH] BAD_WEBHOOK_SIGNATURE: forged or broken webhook from 192.0.2.99
ALERT [MEDIUM] SERVER_ERROR: 500 on GET /api/menu: D1_ERROR: no such table: items
```

## Security controls already in the site

- Passwords hashed with **PBKDF2-SHA256** (100,000 iterations, random salt)
- Session tokens stored only as **SHA-256 hashes**; cookies are `HttpOnly`, `Secure`, `SameSite=Strict`
- **Role-based access control** (owner vs. staff) checked on the server for every admin API call
- **Rate limiting** on sign-in and password changes
- **CSRF** defense: same-origin check + JSON-only requests
- **Content-Security-Policy** and other security headers; no inline scripts
- **Server-side pricing**: the browser sends item IDs only, never prices
- **Webhook signature verification** with constant-time comparison
- API keys stored only as **Cloudflare encrypted secrets**, never in code or the browser
- Automated tests that fail the build if code contains an API key, uses unsafe HTML, or builds SQL from strings

## Roadmap

- [x] Secrets audit + secret scanning in CI
- [x] Client-side tampering tests
- [x] Security event logging + admin Security tab (code + tests complete)
- [x] Log monitoring tool with alert rules
- [ ] Deploy security logging to production and run the IR-001 exercise
- [ ] Individual user accounts (replace shared owner/staff passwords) for accountability
- [ ] Per-account lockout (current limit is per IP only, see IR-001)
- [ ] TOTP multi-factor authentication for the owner
- [ ] Incident ticketing in the admin panel (auto-open tickets from alerts)
- [ ] Cloudflare Access (Zero Trust) in front of `/admin`

## Skills demonstrated

Cloud security (Cloudflare Pages/Workers, D1, secrets management) · IAM / RBAC · security logging
and monitoring · detection engineering · threat modeling · incident response · secure SDLC
(CI secret scanning, security unit tests) · JavaScript / Node.js · SQL · Git / GitHub Actions

## Author

**Emiliano Luna**, B.S. Computer Science (Cybersecurity concentration), St. Edward's University.
GitHub: [@e-103](https://github.com/e-103)
