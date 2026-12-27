# Nocturne OAuth broker worker

Optional Cloudflare Worker adapter for `@nocturne/oauth-broker`. The static site never requires it; Publish works with fine-grained tokens by default.

## Endpoints

- `GET /authorize?origin=https://your-editor-origin` redirects to GitHub OAuth authorize with a random `state` in an HttpOnly, Secure, SameSite=Lax cookie.
- `GET /callback` validates the state cookie, exchanges the code server-side and returns a no-store HTML page that posts `{ type: 'nocturne-oauth-result', ok, token, scope }` to the allowlisted opener origin.
- `GET /health` returns `{ ok: true, service: 'nocturne-oauth-broker' }`.

## Configuration

Create a GitHub OAuth App with callback URL `https://<worker-host>/callback`, enable token expiration in the App settings and request `public_repo` scope. Configure the worker with secrets or bindings:

| Name | Value |
| --- | --- |
| `GITHUB_CLIENT_ID` | OAuth App client id |
| `GITHUB_CLIENT_SECRET` | OAuth App client secret, never committed |
| `ALLOWED_ORIGINS` | Comma separated editor origins, for example `https://vionxmeren.github.io` |
| `OAUTH_SCOPE` | Optional, defaults to `public_repo` |

Build the package, bundle this entry with the workspace dependency and deploy with Wrangler or another Worker bundler. Keep the client secret out of the repository and logs. Add a Cloudflare rate limit rule in front of the worker in addition to its in-isolate limiter, and restrict allowed origins to exact origins.

Set the repository variable `PUBLIC_OAUTH_BROKER_URL` to `https://<worker-host>` to show **Connect with GitHub** in the Publish dialog. `.github/workflows/deploy-site.yml` and `.github/workflows/docs-pr.yml` pass it from `vars.PUBLIC_OAUTH_BROKER_URL`, and local builds can set it as an environment variable. Leave it unset to keep the token-only flow.

## Threat model and guarantees

- No token is stored by the broker. GitHub access tokens return to the browser in a postMessage payload only to the allowlisted origin that opened the popup.
- State is random per authorization request and checked against the HttpOnly cookie on callback. Mismatches and missing cookies fail with 400 before any token exchange.
- Callback pages use `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, a restrictive CSP with a per-response script nonce and a cleared state cookie.
- Tokens are never placed in URLs, query strings, logs or project files. The Publish dialog keeps them in memory or session storage only when the user opts in.
- The built-in limiter is per isolate and per client address. Use Cloudflare WAF rate limiting for production abuse protection.
- The worker does not validate repository access; Publish still checks `/user` and repository push permission before writing.

Do not start a live deployment or register a GitHub OAuth App without Vion's explicit approval. Tests use mocked GitHub token exchange only.
