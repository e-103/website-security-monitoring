# IR-002: AWS access key exposed in an evidence screenshot

| Field | Value |
|---|---|
| Date | 2026-12-15 |
| Detected by | Review of evidence screenshots before committing them (SECURITY.md checklist) |
| Severity | Low (key could only upload to one private bucket) |
| Status | **Resolved.** Exposed keys deleted and replaced |
| Type | **Real incident** (self-caused, caught before anything was made public) |
| Process | NIST SP 800-61 phases: detection and analysis, containment, eradication and recovery, lessons learned |

## Summary
While collecting evidence for the [AWS log archive](../07-aws-log-archive.md), I took a Terminal
screenshot of the least-privilege test. The screenshot also captured the output of `aws configure`,
which shows the **access key ID and secret access key in plain text**. The image was shared for
review in a chat session but was **never committed to git or posted publicly**. The key was
rotated. The replacement key was exposed the same way a second time and was rotated again.

## Impact
The exposed keys belonged to `yumyum-log-uploader`, which has one permission: `s3:PutObject` on one
private bucket. Worst case, someone could have **added** files to the bucket. They could not read,
list, or delete logs, reach any other AWS service, or create costs beyond storage of uploaded files
(and the zero-spend budget would alert on any charge).

## Timeline (CT, approximate to the minute)
| Time | Event |
|---|---|
| ~15:14 | Access key #1 created for `yumyum-log-uploader`, configured with `aws configure` |
| 15:19 | Screenshot taken of both tests. It also shows key #1 in the `aws configure` lines |
| ~15:20 | **Detected** during screenshot review. File renamed `DO-NOT-UPLOAD-…` |
| ~15:21 | **Contained:** key #1 deactivated, then deleted in IAM |
| ~15:22 | Key #2 created and configured. `clear` run before re-running the tests |
| 15:24 | New screenshot still showed key #2. On macOS Terminal, `clear` does not erase scrollback, so the configure lines were still in the window |
| ~15:25 | **Detected again** on review. Safe version produced by cropping to the test output only and masking the account ID |
| ~15:26 | Key #2 deactivated and deleted. Key #3 created and configured; screen wiped with **Cmd+K** (clears scrollback) |
| 15:27:46 | Key #3 used to archive the IR-001 log. Upload succeeded |

## Root cause
1. `aws configure` echoes the keys you paste, and the whole Terminal window was captured.
2. The first fix used `clear`, which only scrolls the view on macOS. **Cmd+K** is what removes the history.
3. Screenshots were reviewed after they were taken, not before.

## Containment, eradication and recovery
- Deactivated, then deleted each exposed key in **IAM → Users → yumyum-log-uploader → Security credentials**.
- Created a new key, reconfigured the `yumyum-uploader` CLI profile, and confirmed it works with a real upload.
- Moved both unsafe screenshots out of the project and deleted them along with the old key `.csv` files.
- Only a cropped, redacted screenshot (test output only, account ID masked) is in this repo.

## Verification
| Check | Result |
|---|---|
| Exposed screenshots absent from git | ✅ never staged; `screenshots/raw/` is git-ignored |
| Repo search for `AKIA` and the account ID | ✅ no matches |
| New key works | ✅ upload at 15:27:46 succeeded |

## Lessons learned / follow-ups
- Treat Terminal windows as sensitive: press **Cmd+K** after entering any credential, and crop to the lines that matter.
- Review every screenshot against [SECURITY.md](../../SECURITY.md) **before** sharing it anywhere, not only before committing.
- A leaked key that can do only one thing is a small incident. That is the point of least privilege, and this incident showed it working.
- [ ] Check **CloudTrail event history** for any use of the deleted key IDs after 15:19 CT
- [ ] Confirm `yumyum-log-uploader` shows exactly one active access key
- [ ] Move to short-lived credentials so there is no long-lived secret to leak
