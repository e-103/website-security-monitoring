# 7. AWS log archive (S3 + IAM)

Cloudflare Pages does not keep logs, and the site's own `security_events` table deletes events after
30 days. To keep investigation evidence longer, exported security logs are copied to a **private
Amazon S3 bucket** in my own AWS account, uploaded by an IAM user that is only allowed to add files.

**Status (2026-12-15):** account secured, bucket created, least-privilege uploader tested, and the
IR-001 production log export archived. Automatic daily uploads and CloudTrail are next (see roadmap).

## Architecture

```mermaid
flowchart LR
    D1[(security_events<br/>Cloudflare D1)] -->|export-events<br/>IPs masked| F[Evidence file<br/>on my laptop]
    F -->|aws s3 cp<br/>profile: yumyum-uploader| S3[(S3 bucket<br/>private, versioned)]
    U[IAM user<br/>yumyum-log-uploader] -. only s3:PutObject .-> S3
    A[IAM user<br/>emiliano-admin + MFA] -->|daily admin work| S3
    R[Root user + MFA] -. emergency only .-> AWS[AWS account]
    B[Zero-spend budget] -->|email alert| ME[Me]
```

## Controls

| # | Control | Why it matters | Evidence |
|---|---|---|---|
| 1 | **MFA on the root user** | Root can do anything, including closing the account. A stolen password alone is no longer enough | Done in console (no screenshot: the page shows account details) |
| 2 | **Separate admin IAM user (`emiliano-admin`) with its own MFA** | Root is not used for daily work. Each login has its own second factor | Signed in as `emiliano-admin` in all S3 screenshots |
| 3 | **Zero-spend budget alert** | Emails me if anything costs even one cent, so a mistake or a stolen key can't quietly run up a bill | Set in Billing and Cost Management |
| 4 | **Block all public access** on the bucket | Nothing in the bucket can be made public by mistake, even with a bad policy | [aws-s3-public-access-blocked.png](../screenshots/aws-s3-public-access-blocked.png) |
| 5 | **Bucket versioning** | An overwritten or deleted log can be recovered | [aws-s3-versioning-enabled.png](../screenshots/aws-s3-versioning-enabled.png) |
| 6 | **Least-privilege uploader** (`yumyum-log-uploader`) | No console access, one permission only. If its key leaks, an attacker can add files but cannot read, list, or delete logs | [aws-iam-least-privilege-test.png](../screenshots/aws-iam-least-privilege-test.png) |
| 7 | **Access keys kept off the repo** | Keys live in the AWS CLI profile on my laptop only. Rotated after a screenshot exposed them ([IR-002](incidents/IR-002-access-key-exposure.md)) | IR-002 |

### Uploader policy (inline, `yumyum-upload-only`)

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::yumyum-security-logs-emiliano/*"
    }
  ]
}
```

Anything not allowed is denied by default, so this user cannot `ListBucket`, `GetObject`, or `DeleteObject`.

## Tests

| Test | Command | Expected | Result |
|---|---|---|---|
| Uploader can add a file | `aws s3 cp test-log.txt s3://yumyum-security-logs-emiliano/test/test-log.txt --profile yumyum-uploader` | `upload:` | ✅ Pass |
| Uploader cannot list the bucket | `aws s3 ls s3://yumyum-security-logs-emiliano --profile yumyum-uploader` | `AccessDenied` on `s3:ListBucket` | ✅ Pass (denied: "no identity-based policy allows the s3:ListBucket action") |
| Real security log archived | `aws s3 cp evidence/logs/ir001-prod-security-events.md s3://yumyum-security-logs-emiliano/logs/ir001-prod-security-events.md --profile yumyum-uploader` | File appears in `logs/` | ✅ Pass, 8.9 KB at 15:27:46 CT ([aws-s3-log-uploaded.png](../screenshots/aws-s3-log-uploaded.png)) |

The archived file is the same IP-masked export already published in this repo, so the bucket holds
no data that is more sensitive than what is public here.

## What is *not* in this repo

AWS account ID, access key IDs, secret keys, sign-in URLs, and root email. Screenshots are cropped
so the account menu (which shows the account ID) is not visible.

## Next steps

- [ ] Turn on **CloudTrail** so every API call in the account is logged (who did what, when)
- [ ] Schedule the export + upload to run daily instead of by hand
- [ ] Add an **S3 lifecycle rule** (for example, move logs to cheaper storage after 30 days)
- [ ] Replace the long-lived access key with short-lived credentials (IAM Identity Center or `aws login`)
