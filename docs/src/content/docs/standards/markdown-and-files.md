---
title: Markdown and files
description: Markdown rules, naming, frontmatter, links, images, placeholders and template-only blocks.
---

These rules keep prose, configuration and translations consistent across the repository.

## Files and encoding

- Use UTF-8, LF line endings and a final newline. `.editorconfig` enforces these settings.
- Use lowercase kebab-case names for docs, scripts, assets and images. Name images with descriptive terms.
- Root health files use UPPER_SNAKE names as GitHub expects, such as `CONTRIBUTING.md`.
- Root translations add the `.ja.md` or `.zh-CN.md` suffix.
- Do not commit secrets, tokens, private emails or personal data. Use the documented placeholders instead.

## Markdown rules

- Use ATX headings with `##`. Keep one H1 in each root document and never skip heading levels.
- Put a language on every fenced code block.
- Keep table pipes and alignment consistent.
- Do not leave trailing spaces except for Markdown hard breaks.
- `<picture>` and `<details>` are allowed. Avoid other raw HTML.
- Lint Markdown and MDX files before you open a pull request:

```sh
npm run lint:md
```

## Frontmatter

Every docs page starts with YAML frontmatter containing `title` and `description`. Optional keys such as `sidebar.order` and `sidebar.label` must match across all locales. Never translate frontmatter keys.

```yaml
---
title: Getting started
description: Install the project and run the docs site locally.
sidebar:
  order: 2
---
```

## Links and images

- Use relative links for pages inside the docs site so the link keeps the visitor's locale and the repository base path.
- Link to root repository files with the placeholder URL, for example `https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CONTRIBUTING.md`.
- Never hard-code the repository owner or name when a relative link or placeholder works.
- Write descriptive link text instead of phrases like "click here".
- Give every informative image alt text translated in all three locales. Decorative images use empty alt text.

## Placeholders and template-only blocks

Placeholders use `{{UPPER_SNAKE}}` tokens and are never renamed:

- `{{PROJECT_NAME}}` for the kebab-case repository and package name.
- `{{PROJECT_TITLE}}` for the human-readable title.
- `{{OWNER}}` for the GitHub user or organization.
- `{{DESCRIPTION}}` for the one-line description.
- `{{EMAIL}}` for the contact email.
- `{{YEAR}}` for the copyright year.
- `{{TEMPLATE_REPO}}` for the template source in `owner/prelude` form.

Keep the same placeholder tokens in every translation. Template-only blocks are wrapped in paired markers and stripped by `npm run init`:

```text
<!-- prelude:template-only:start -->
Content shown only in the Prelude template.
<!-- prelude:template-only:end -->
```

The inverse generated-only comment block keeps placeholder badges hidden in Prelude's own README until `npm run init` unwraps them. Read the [translation workflow](../translations/) and the [customize guide](../handbook/customize/) for the full replacement rules.
