# Nocturne OAuth broker worker

Optional Cloudflare Worker adapter for `@nocturne/oauth-broker`. The static site never requires it; Publish works with fine-grained tokens by default.

## Endpoints

- `GET /authorize?origin=https://your-editor-origin` redirects to GitHub OAuth authorize with a short-lived, HMAC-signed `state` bound to the allowlisted origin.
- `GET /callback` verifies the signed state without cookies, exchanges the code server-side and returns a no-store HTML page that posts `{ type: 'nocturne-oauth-result', ok, token, scope }` to the allowlisted opener origin.
- `GET /health` returns `{ ok: true, service: 'nocturne-oauth-broker' }`.

## Configuration

Create a GitHub OAuth App with callback URL `https://<worker-host>/callback`, enable token expiration in the App settings and request `public_repo` scope. Configure the worker with secrets or bindings:

| Name | Value |
| --- | --- |
| `GITHUB_CLIENT_ID` | OAuth App client id |
| `GITHUB_CLIENT_SECRET` | OAuth App client secret, never committed |
| `ALLOWED_ORIGINS` | Comma separated editor origins, for example `https://vionxmeren.github.io` |
| `OAUTH_SCOPE` | Optional, defaults to `public_repo` |

Build the package, bundle this entry with the workspace dependency and deploy with the committed Wrangler config:

```sh
npm install
npm run build --workspace @nocturne/oauth-broker
npx wrangler@4 deploy --config workers/oauth/wrangler.toml
```

`workers/oauth/wrangler.toml` sets the Worker name, compatibility date, source maps, Workers Observability and an `OAUTH_RATE_LIMITER` Durable Object binding for the `OAuthRateLimiter` class with a `v1` SQLite migration. The Durable Object enforces a strict 20 units per 60 seconds per client IP across all Cloudflare locations: `/authorize` costs 1 unit, `/callback` costs 2 units because it calls GitHub, and `/health` is exempt. Expired windows are cleared by a Durable Object alarm. The Worker uses a Durable Object instead of relying only on the approximate Cloudflare Rate Limiting binding so the limit is enforced consistently across isolates and locations. The in-isolate 30 requests per minute limiter and Cloudflare's network DDoS protection stay in place. If the Durable Object errors, the Worker fails closed with a 503. A zone WAF rate limit rule is optional only when the Worker is later served from a custom domain.

Keep the client secret out of the repository and logs, and restrict allowed origins to exact origins. Set Worker secrets with `npx wrangler@4 secret put <NAME> --config workers/oauth/wrangler.toml`.

Set the repository variable `PUBLIC_OAUTH_BROKER_URL` to `https://<worker-host>` to show **Connect with GitHub** in the Publish dialog. `.github/workflows/deploy-site.yml` and `.github/workflows/docs-pr.yml` pass it from `vars.PUBLIC_OAUTH_BROKER_URL`, and local builds can set it as an environment variable. Leave it unset to keep the token-only flow.

## Threat model and guarantees

- No token is stored by the broker. GitHub access tokens return to the browser in a postMessage payload only to the allowlisted origin that opened the popup.
- State is random per authorization request, HMAC-SHA256 signed with the OAuth client secret, bound to the allowlisted origin and expires after 10 minutes. No cookie is required, so popup sign-in works even when browser cookies are restricted. Missing, tampered, mismatched or expired states fail with 400 before any token exchange.
- Callback pages use `Cache-Control: no-store`, `Referrer-Policy: no-referrer` and a restrictive CSP with a per-response script nonce.
- Every response sends `Strict-Transport-Security: max-age=31536000`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` and `X-Content-Type-Options: nosniff`.
- Tokens are never placed in URLs, query strings, logs or project files. The Publish dialog keeps them in memory or session storage only when the user opts in.
- The built-in limiter is per isolate and per client address. The `OAUTH_RATE_LIMITER` Durable Object adds a strict shared limit of 20 units per 60 seconds per client IP, keyed from `cf-connecting-ip`, with `/callback` weighted at 2 units. `/health` bypasses the Durable Object. Checks for one client IP are serialized by the Durable Object and expired windows are cleared with an alarm; a zone WAF rule on a custom domain is optional extra protection.
- The worker does not validate repository access; Publish still checks `/user` and repository push permission before writing.

Do not start a live deployment or register a GitHub OAuth App without Vion's explicit approval. Tests use mocked GitHub token exchange only.
