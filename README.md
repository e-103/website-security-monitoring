# Website Security Monitoring

**Security logging, log analysis, threat detection, incident investigation, and AWS cloud security** for a web app I
built and deployed: an online ordering site for a family-owned restaurant, hosted on
**Cloudflare Pages** with **Pages Functions** (serverless API) and a **D1** (SQLite) database.
The site is a student project, deployed privately behind a sign-in and never used for real orders, so the
incident below is a controlled exercise I ran on my own site.

**At a glance**
- Investigated a gap where brute-force sign-in attempts left **no logs**, ran a root cause analysis,
  and deployed a fix to production ([IR-001](docs/incidents/IR-001-brute-force-visibility.md))
- Built **security event logging** into the app and an owner-only **Security dashboard** for log review
- Wrote a **log monitoring tool** (mini-SIEM) with detection rules for brute force, scanning,
  forged webhooks, and server errors
- Archived security logs in **AWS S3** with **IAM least privilege**, **MFA**, and a zero-spend budget alert ([AWS log archive](docs/07-aws-log-archive.md))
- Caught and contained a real **access key exposure** in my own evidence screenshot, and rotated the key ([IR-002](docs/incidents/IR-002-access-key-exposure.md))
- Backed up each test with a **screenshot and a labeled log export** ([evidence](evidence/README.md))

This repo holds the **monitoring tools, security documentation, evidence, and incident reports**.
The website's **security logging code** is in [app-logging](app-logging). The rest of the site's code is private; I'm
happy to walk through it on a call.

> **Safe to be public:** this repo contains no API keys, AWS access keys, passwords, account IDs, database IDs,
> customer data, or real visitor IP addresses. Real logs are written to a git-ignored folder,
> and a secret scanner runs on every push. See [SECURITY.md](SECURITY.md).

---

## What this project does

| Area | What I built / did | Where |
|---|---|---|
| **Security event logging** | The site records sign-ins, failed sign-ins, denied requests (401/403), rate limiting (429), forged payment webhooks, and server errors to an append-only database table, and shows them to the owner in an admin **Security** tab | [code](app-logging), [docs/05-security-logging.md](docs/05-security-logging.md) |
| **Log monitoring (mini-SIEM)** | `log-watcher` streams Cloudflare's live logs, saves them locally (Pages does not keep logs), and raises alerts for brute-force logins, scanning, forged webhooks, and errors | [tools/log-watcher](tools/log-watcher) |
| **Threat model** | Who would attack a restaurant ordering site, what they want, and which control stops them | [docs/02-threat-model.md](docs/02-threat-model.md) |
| **Secrets management** | Verified no API keys are exposed in the browser, the code, or git history; added secret scanning to CI | [docs/03-secrets-management.md](docs/03-secrets-management.md) |
| **Security testing** | "Never trust the client": tested that browser-side tampering cannot change prices or reach admin data | [docs/04-client-side-trust-test.md](docs/04-client-side-trust-test.md) |
| **AWS log archive** | Exported security logs are stored in a private, versioned **S3** bucket. A dedicated **IAM** user can only upload (`s3:PutObject`), tested to be denied everything else; root and admin users use **MFA** | [docs/07-aws-log-archive.md](docs/07-aws-log-archive.md) |
| **Evidence** | Every test has a redacted screenshot and a labeled log export (IPs masked) | [evidence/README.md](evidence/README.md) |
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
    SE -->|export-events<br/>IPs masked| EX[Evidence files]
    EX -->|AWS CLI<br/>upload-only IAM user| S3[(AWS S3 bucket<br/>private, versioned)]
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

Export stored events from the live database as a labeled evidence file (IPs masked):

```bash
cd tools/export-events
node export.mjs --db <d1-database-name> --hours 24 --out ../../evidence/logs/<name>.md --title "..." --env "Production"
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
- [x] Deployed security logging to production (PR #1, deploy #7) and ran the IR-001 exercise on the live site
- [x] Archived security logs in AWS S3 with a least-privilege IAM uploader ([doc](docs/07-aws-log-archive.md))
- [ ] AWS CloudTrail + scheduled daily log upload to S3
- [ ] Individual user accounts (replace shared owner/staff passwords) for accountability
- [ ] Per-account lockout (current limit is per IP only, see IR-001)
- [ ] TOTP multi-factor authentication for the owner
- [ ] Incident ticketing in the admin panel (auto-open tickets from alerts)
- [ ] Cloudflare Access (Zero Trust) in front of `/admin`

## Skills demonstrated

| Area | Skills (each linked to where it was done) |
|---|---|
| **Security operations** | Log analysis · log monitoring · security event logging ([doc](docs/05-security-logging.md)) · alert triage · threat detection / detection engineering ([rules](tools/log-watcher/rules.mjs)) · SIEM concepts ([log-watcher](tools/log-watcher)) |
| **Incident response** | Incident investigation · root cause analysis · containment and remediation · credential rotation · lessons learned, following the NIST SP 800-61 phases ([IR-001](docs/incidents/IR-001-brute-force-visibility.md), [IR-002](docs/incidents/IR-002-access-key-exposure.md), [runbook](docs/06-monitoring-runbook.md)) |
| **Cloud security** | **AWS:** IAM users and policies · least privilege · MFA · root account protection · S3 (Block Public Access, versioning) · AWS CLI · cost controls (AWS Budgets) ([doc](docs/07-aws-log-archive.md)) · access key rotation ([IR-002](docs/incidents/IR-002-access-key-exposure.md)) · **Cloudflare:** Pages / Workers (serverless) · D1 database · secrets management ([audit](docs/03-secrets-management.md)) · role-based access control |
| **Application security** | Authentication · brute-force mitigation (rate limiting) · OWASP Top 10 controls: XSS, CSRF, SQL injection, broken access control ([threat model](docs/02-threat-model.md), [tests](docs/04-client-side-trust-test.md)) |
| **DevSecOps** | CI/CD with GitHub Actions · secret scanning (gitleaks, push protection) · pull requests and code review · change management · automated security tests |
| **Languages and tools** | JavaScript / Node.js · SQL · JSON (IAM policies) · Git / GitHub · Chrome DevTools · Wrangler CLI · AWS CLI |

## Author

**Emiliano Luna**, B.S. Computer Science (Cybersecurity concentration), St. Edward's University.
GitHub: [@e-103](https://github.com/e-103)
