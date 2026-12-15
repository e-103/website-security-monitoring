# Security policy

## What this repository contains

Documentation, test evidence, and a monitoring tool. **It must never contain:** API keys or
tokens, AWS access keys, passwords, Cloudflare or AWS account IDs, database IDs, customer data, or real visitor IP addresses.

Safeguards:
- `.gitignore` excludes log files, `.env`/`.dev.vars`, and unredacted screenshots
- **gitleaks** scans every push and pull request (`.github/workflows/secret-scan.yml`)
- GitHub secret scanning and push protection are enabled
- Example data uses documentation-only IP ranges (`192.0.2.x`, `198.51.100.x`, `203.0.113.x`, RFC 5737)

## Before committing a screenshot

- [ ] No password fields with visible text, no cookies, no tokens in the address bar (`?t=…`)
- [ ] Personal info (names, phone numbers, emails) blurred or replaced with test data
- [ ] Real visitor IP addresses masked
- [ ] No Cloudflare account ID, API token, or dashboard URLs containing account IDs
- [ ] No AWS account ID (top-right account menu): crop below the console header
- [ ] Terminal: no `aws configure` lines or other typed credentials. Press **Cmd+K** (not `clear`) before taking the screenshot ([IR-002](docs/incidents/IR-002-access-key-exposure.md))
- [ ] Review the screenshot **before** sharing it anywhere, not just before committing

## Reporting a vulnerability

If you find a security issue in this project or the website it monitors, please don't open a
public issue. Contact me through my GitHub profile ([@e-103](https://github.com/e-103)), and
I'll respond as soon as I can.
