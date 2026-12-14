# 6. Monitoring runbook

## Daily / weekly check (5 minutes)

1. Sign in to `/admin` as owner → **Security** tab → "Last 7 days".
2. Look at **high** severity rows first: `rate_limited`, `password_changed`, `bad_webhook_signature`, `server_error`.
3. Check **Most denied IP addresses**. Many failures from one IP means someone is guessing passwords.
4. Any `password_changed` you didn't do yourself is an **incident**. Go to the response steps below.

## Watching live

```bash
cd tools/log-watcher
node watch.mjs --project <pages-project-name>
```

Or without the tool: `npx wrangler pages deployment tail --project-name <name> --format pretty`

## Alert → response

| Alert | What it likely means | Response |
|---|---|---|
| `BRUTE_FORCE_LOGIN` | Password guessing | Confirm passwords are long and unique; consider changing them; watch for `login_success` from the same IP (that would mean a compromise) |
| `RATE_LIMIT_TRIGGERED` | The limiter is doing its job | Note the IP; if repeated, block it in Cloudflare (Security → WAF → custom rule) |
| `BAD_WEBHOOK_SIGNATURE` | Forged payment notification, or a misconfigured secret | Check the provider dashboard: did a real payment fail? If not, it's an attack; it was rejected |
| `SERVER_ERROR` | Bug or outage | Reproduce locally, fix on a branch, test on a preview deployment, then deploy |
| `ADMIN_PROBING` / `PATH_SCANNING` | Automated scanner | Usually no action; confirm every response was 401/403/404 |

## Suspected compromise

1. Change the owner password (this signs out every device).
2. Change the staff password.
3. Review the Security tab for `login_success` from unknown IPs, and the order and menu history.
4. Rotate API keys if there's any chance they were exposed.
5. Write an incident report from `docs/incidents/TEMPLATE.md`.

## Making a fix (change process)

**Never edit production directly.**

1. Branch → change → `npm test` → test locally (`npm run dev`).
2. Deploy to a **preview URL** (each non-main branch gets its own) and test there.
3. Open a pull request, review the diff, merge → production deploy.
4. Verify the fix on production, then update the incident report.
