# Evidence: screenshots and security logs

Every test and investigation in this project has two kinds of proof: a **screenshot** (what a person saw)
and an exported **security log** (what the system recorded), ready for log analysis. Each log file opens with a summary table saying what it is,
when and where it was captured, what to look for, and the result.

All times are US Central (CT). Public IP addresses are masked; no passwords, cookies, tokens, or
customer data appear anywhere.

| Test | What was tested | Environment | Screenshot | Log | Result |
|---|---|---|---|---|---|
| **TC-02** | Admin API refuses a request with no sign-in | Local | [tc02-unauthorized-401.png](../screenshots/tc02-unauthorized-401.png) | [tc02-unauthorized-401.md](logs/tc02-unauthorized-401.md) | ✅ 401 returned |
| **IR-001 (local)** | Failed and successful sign-ins are stored and reviewable | Local | [ir001-local-terminal.png](../screenshots/ir001-local-terminal.png), [ir001-local-security-tab.png](../screenshots/ir001-local-security-tab.png) | [ir001-local-security-events.md](logs/ir001-local-security-events.md) | ✅ 4/4 attempts recorded |
| **IR-001 (production)** | Rate limiter blocks repeated sign-ins on the live site, and the block is recorded | **Production** | [ir001-prod-rate-limited.png](../screenshots/ir001-prod-rate-limited.png) | [ir001-prod-security-events.md](logs/ir001-prod-security-events.md) | ✅ HTTP 429 shown and stored (14 events) |
| **AWS-01** | S3 bucket blocks all public access and keeps versions | AWS | [aws-s3-public-access-blocked.png](../screenshots/aws-s3-public-access-blocked.png), [aws-s3-versioning-enabled.png](../screenshots/aws-s3-versioning-enabled.png) | n/a (console settings) | ✅ Public access blocked, versioning on |
| **AWS-02** | Upload-only IAM user can add files but is denied listing | AWS CLI | [aws-iam-least-privilege-test.png](../screenshots/aws-iam-least-privilege-test.png) | Shown in screenshot | ✅ `upload:` then `AccessDenied` |
| **AWS-03** | Production security log archived to S3 | AWS | [aws-s3-log-uploaded.png](../screenshots/aws-s3-log-uploaded.png) | [ir001-prod-security-events.md](logs/ir001-prod-security-events.md) | ✅ Stored in `logs/` |
| **IR-002** | Access key exposed in a screenshot, detected and rotated | Local | Unsafe originals deleted (not published, by design) | [IR-002 report](../docs/incidents/IR-002-access-key-exposure.md) | ✅ Keys rotated |

## How to read a log file

1. **Summary table** at the top: environment, time range, number of events, where the data came from.
2. **What to look for:** the specific lines that prove the result.
3. **Events table:** one row per event, oldest first. Columns:
   - **Severity:** `info` (normal), `low`, `medium` (suspicious), `high` (act on it)
   - **Event:** what happened, e.g. `login_failed`, `rate_limited`
   - **HTTP status:** what the server answered (200 OK, 401 not signed in, 429 too many attempts)
   - **Request:** the method and path
   - **Role:** who signed in (`owner`/`staff`)
   - **IP:** masked source address
   - **Detail:** short reason code
4. **Raw log lines:** the exact JSON the server printed, for anyone who wants to check the table against the source.

## How the logs were produced

- **Local and production event logs:** exported from the site's `security_events` table with
  [`tools/export-events`](../tools/export-events), which masks IPs automatically.
- **Console log (TC-02):** transcribed from the browser console screenshot.
- The website code that records these events: see [docs/05-security-logging.md](../docs/05-security-logging.md).
