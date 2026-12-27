# Screenshots (evidence log)

For the full index of tests, screenshots, and logs, see [evidence/README.md](../evidence/README.md).

Redacted evidence for the test cases and incident reports. Every image here was checked against
the [SECURITY.md](../SECURITY.md) checklist and cropped to the application only (no browser tabs,
real IP addresses, passwords, tokens, or personal details).

> **Privacy note:** gray boxes cover the business name and logo for privacy purposes. Nothing else in
> those screenshots was changed.

Naming: `<test-or-incident-id>-<what-it-shows>.png`. Unedited originals go in `screenshots/raw/`
(git-ignored); only redacted copies are committed here.

---

## TC-02: Admin API refuses unauthenticated requests
**File:** [`tc02-unauthorized-401.png`](tc02-unauthorized-401.png) · **Log:** [`tc02-unauthorized-401.md`](../evidence/logs/tc02-unauthorized-401.md) · **Environment:** local dev server · **Date:** 2026-12-14

| What it shows | What it proves |
|---|---|
| `fetch('/api/admin/order')` → **404 Not Found** | A mistyped path doesn't exist on the server |
| `fetch('/api/admin/orders')` → **401 Unauthorized** | The real admin route exists, but the server refuses it without a valid session: authorization is enforced **server-side**, not by hiding buttons in the browser |
| Chrome's yellow **"Don't paste code into the DevTools Console…"** warning, then `allow pasting` | Chrome's self-XSS protection; the command was reviewed (one read-only request printing a status code) before being allowed |

**Result:** ✅ Pass

---

## IR-001: Failed sign-ins are recorded (local)
**File:** [`ir001-local-terminal.png`](ir001-local-terminal.png) · **Log:** [`ir001-local-security-events.md`](../evidence/logs/ir001-local-security-events.md) · **Environment:** local dev server · **Date:** 2026-12-14, 12:18 CT

| What it shows | What it proves |
|---|---|
| Three `{"security_event":{"type":"login_failed","severity":"medium",…}}` lines, each followed by `POST /api/admin/login 401 Unauthorized` | The logging hook runs on every failed sign-in and emits one structured JSON line (what Cloudflare's live log stream shows in production) |
| Fields logged: time, type, severity, IP, method, path, status, user agent, detail `bad_login` | No password, cookie, or request body appears in the log. The privacy rules in `docs/05-security-logging.md` hold |
| `GET /.well-known/appspecific/com.chrome.devtools.json 404` | Normal Chrome DevTools probe, not an attack; it's outside `/api/*` so it was correctly **not** logged as a security event |

**Result:** ✅ Pass

---

## IR-001: Owner can review events in the Security tab (local)
**File:** [`ir001-local-security-tab.png`](ir001-local-security-tab.png) · **Log:** [`ir001-local-security-events.md`](../evidence/logs/ir001-local-security-events.md) · **Environment:** local dev server · **Date:** 2026-12-14, 12:23 CT · **Redacted:** business branding covered for privacy

| What it shows | What it proves |
|---|---|
| Header shows the **Owner** role with the new **Security** tab | The tab is available to the owner role (staff accounts don't get it) |
| Summary: `medium · login_failed · 3` and `info · login_success · 1` | Events were **stored** in the `security_events` table, not just printed, so they survive after nobody is watching. This closes the IR-001 gap |
| Most denied IP addresses: `::1: 3 denied/failed requests` | Per-IP aggregation works (`::1` is IPv6 "this computer" in local testing) |
| Recent events: 3 × `login_failed` 401 at 12:18:07 / 12:18:09 / 12:18:12, then `login_success (owner)` 200 at 12:22:42 | Full timeline is reconstructable from stored data, including which role signed in |

**Result:** ✅ Pass

---

## IR-001: Rate limiter blocks repeated sign-ins (production)
**File:** [`ir001-prod-rate-limited.png`](ir001-prod-rate-limited.png) · **Log:** [`ir001-prod-security-events.md`](../evidence/logs/ir001-prod-security-events.md) · **Environment:** **live site** (`/admin`) · **Date:** 2026-12-14, 13:21 CT · **Redacted:** business branding covered for privacy

| What it shows | What it proves |
|---|---|
| "Too many sign-in attempts. Wait 15 minutes and try again." | After 8 attempts in 15 minutes from one IP, the server returns **HTTP 429** |
| The block applied even when the **correct** password was entered | The limit is checked **before** the password, so an attacker can't keep testing guesses during a lockout |
| Taken on the production site after deploy #7 | The control works in production, not only locally. The same logging code verified locally stores this block as `rate_limited` (high severity); see the production log export |

**Result:** ✅ Pass. Note: per-IP limits can be bypassed by rotating IPs; per-account lockout is a follow-up in IR-001.

---

## AWS: S3 bucket blocks all public access
**File:** [`aws-s3-public-access-blocked.png`](aws-s3-public-access-blocked.png) · **Doc:** [07-aws-log-archive.md](../docs/07-aws-log-archive.md) · **Environment:** AWS (us-east-2) · **Date:** 2026-12-15, 15:07 CT

| What it shows | What it proves |
|---|---|
| **Block *all* public access: On**, with all 4 individual settings checked | No ACL or bucket policy can make the security logs public, even by mistake |

**Result:** ✅ Pass. Cropped below the console header so the AWS account ID is not shown.

---

## AWS: S3 bucket versioning is enabled
**File:** [`aws-s3-versioning-enabled.png`](aws-s3-versioning-enabled.png) · **Doc:** [07-aws-log-archive.md](../docs/07-aws-log-archive.md) · **Environment:** AWS (us-east-2) · **Date:** 2026-12-15, 15:07 CT

| What it shows | What it proves |
|---|---|
| **Bucket Versioning: Enabled** on `yumyum-security-logs-emiliano` | An overwritten or deleted log file can be recovered |

**Result:** ✅ Pass

---

## AWS: Least-privilege IAM uploader
**File:** [`aws-iam-least-privilege-test.png`](aws-iam-least-privilege-test.png) · **Doc:** [07-aws-log-archive.md](../docs/07-aws-log-archive.md) · **Environment:** AWS CLI on my laptop · **Date:** 2026-12-15, 15:24 CT

| What it shows | What it proves |
|---|---|
| `aws s3 cp … --profile yumyum-uploader` → `upload: ./test-log.txt to s3://…` | The uploader user **can** add files to the bucket |
| `aws s3 ls … --profile yumyum-uploader` → `AccessDenied … not authorized to perform: s3:ListBucket` | The same user **cannot** list (or read, or delete) anything. Least privilege is enforced by AWS, not by trust |

**Result:** ✅ Pass. Cropped to the test output only and the account ID masked; the original capture exposed access keys and was deleted ([IR-002](../docs/incidents/IR-002-access-key-exposure.md)).

---

## AWS: Production security log archived in S3
**File:** [`aws-s3-log-uploaded.png`](aws-s3-log-uploaded.png) · **Log:** [`ir001-prod-security-events.md`](../evidence/logs/ir001-prod-security-events.md) · **Environment:** AWS (us-east-2) · **Date:** 2026-12-15, 15:27 CT

| What it shows | What it proves |
|---|---|
| `logs/ir001-prod-security-events.md`, 8.9 KB, uploaded 15:27:46 | The IR-001 production log export was archived in S3 by the upload-only IAM user |

**Result:** ✅ Pass
