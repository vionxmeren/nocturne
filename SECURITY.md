**English** · [日本語](SECURITY.ja.md) · [简体中文](SECURITY.zh-CN.md)

# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x | Yes |
| < 0.1 | No |

Security fixes are applied to the latest released version on `production`. Before the first release, the default branch is the supported version.

## Reporting a vulnerability

Do not open a public issue for a security vulnerability.

Report it privately through GitHub private vulnerability reporting:

- [Report a vulnerability](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/security/advisories/new)
- [Published security advisories](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/security/advisories)

You can also use the repository **Security** tab and select **Report a vulnerability**.

## What to include

A useful report includes:

- A short summary of the problem and the affected area (docs site, workflows, scripts, templates or forms).
- The version, commit or file path you tested.
- Clear steps to reproduce the issue.
- What an attacker could do and what impact it has.
- Proof of concept or logs, with secrets removed.
- A suggested fix or mitigation, if you have one.
- A CWE identifier if you know it.
- How we should contact you. The advisory thread is fine by default.

## Response timeline

- Acknowledgement: within 3 business days.
- Initial triage and severity assessment: within 7 business days.
- Coordinated disclosure target: within 90 days of the report, unless a fix needs more time and both sides agree to extend it.
- We will keep you updated in the advisory thread and credit you in the advisory unless you prefer otherwise.

## Scope

### In scope

- Vulnerabilities in this repository's code, scripts, workflows and templates.
- Leaks of secrets or tokens through repository files, logs or workflows.
- Supply chain problems in pinned dependencies or GitHub Actions used here.
- Access control problems in recommended repository settings or rulesets.
- Security issues in the documentation site that could affect visitors.

### Out of scope

- Vulnerabilities in third-party platforms (GitHub, Cloudflare, npm, shields.io) that should be reported to those vendors.
- Spam, social engineering or reports that need physical access to a maintainer's device.
- Automated scanner output without a clear reproduction or impact.
- Missing security headers or best-practice suggestions with no demonstrated impact.
- Issues already fixed on the latest supported version.

## Safe harbor

We will not pursue legal action or ask GitHub to suspend an account for good-faith security research that:

- Stays within the scope above,
- Avoids privacy violations, data destruction and service disruption,
- Uses only test accounts or your own data,
- Gives us reasonable time to fix the issue before public disclosure.

## Credits

Thank you for helping keep {{PROJECT_TITLE}} and its users safe. With your permission, we will credit you in the security advisory and release notes.
