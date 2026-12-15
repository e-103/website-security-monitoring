# 3. Secrets management

## Inventory

| Secret | Used for | Where it lives | Where it must never be |
|---|---|---|---|
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Card checkout, webhook verification | Cloudflare encrypted secret | Code, browser, git |
| `SQUARE_ACCESS_TOKEN`, `SQUARE_WEBHOOK_SIGNATURE_KEY` | Card checkout (alternative) | Cloudflare encrypted secret | Code, browser, git |
| `RESEND_API_KEY` | Order confirmation emails | Cloudflare encrypted secret | Code, browser, git |
| `TURNSTILE_SECRET` | Bot check on checkout | Cloudflare encrypted secret | Code, browser, git |
| `CLOUDFLARE_API_TOKEN` | Automatic deploys | GitHub Actions repository secret | Code, git |
| AWS access key for `yumyum-log-uploader` | Uploading log exports to S3 ([doc](07-aws-log-archive.md)) | AWS CLI profile on my laptop (`~/.aws/credentials`) | Code, git, screenshots, chat. Rotated after [IR-002](incidents/IR-002-access-key-exposure.md) |
| Local copies for testing | Development | `.dev.vars` (listed in `.gitignore`) | Git |

## Public vs. secret keys

Some keys are **designed to be public**: the Turnstile *site key* and Stripe `pk_` keys appear in
the browser on purpose. Only *secret* keys (`sk_`, `whsec_`, `re_`, the Turnstile secret) must stay
on the server. Finding a public key in page source is not a leak.

## Audit performed (December 2026)

| Check | Method | Result |
|---|---|---|
| Files served to browsers | Searched `public/` for key patterns (`sk_live`, `sk_test`, `whsec_`, `re_`, `AKIA`, `ghp_`, …) | ✅ None. Only customer order-link tokens, which are meant to be there |
| Source code | Same search across the repo (excluding dependencies) | ✅ Only placeholders in `.dev.vars.example` and test fixtures |
| Git history | Searched every committed file name and every added line in history | ✅ `.dev.vars` never committed; no real keys in any commit |
| API responses | Reviewed `providerStatus()` and public routes | ✅ Server reports only true/false for "is payment set up", never the key |
| Live site | Chrome DevTools → Sources → search all files; Network tab responses | Not yet run |

## Controls

1. Keys only in Cloudflare secrets (`npx wrangler pages secret put NAME`)
2. `.dev.vars` in `.gitignore`
3. A unit test in the website repo fails the build if source files look like they contain a key
4. **gitleaks** secret scanning on every push (`.github/workflows/secret-scan.yml`)
5. GitHub **secret scanning + push protection** enabled in repository settings

## If a key leaks

1. **Rotate first:** create a new key in the provider's dashboard and revoke the old one. Deleting it from git is not enough; it's already exposed.
2. Update the Cloudflare secret with the new key and redeploy.
3. Check the provider's logs for use of the old key.
4. Write an incident report in `docs/incidents/`.
