# IR-001 log: Production security events (pending export)

This file is replaced by a real export from the live database by running:

```bash
cd tools/export-events
node export.mjs --db yumyum-db --hours 3 --out ../../evidence/logs/ir001-prod-security-events.md \
  --title "IR-001 log: Security events on the live site" --env "Production (live site)"
```

Expected contents once exported: the `auth_denied` check at ~13:13 CT, the failed sign-ins, the
`rate_limited` (HTTP 429) block at ~13:21 CT shown in `screenshots/ir001-prod-rate-limited.png`, and
the owner `login_success` after the lockout. Public IP addresses are masked automatically.
