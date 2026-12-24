**English** · [日本語](ACCESSIBILITY.ja.md) · [简体中文](ACCESSIBILITY.zh-CN.md)

# Accessibility

{{PROJECT_TITLE}} aims to make its documentation and project materials usable by as many people as possible.

## Goals

- **Documentation site:** target WCAG 2.2 Level AA.
- **Reading experience:** clear headings, short paragraphs, descriptive link text, readable line lengths and good color contrast in light and dark themes.
- **Keyboard access:** every menu, link, search field and theme switch should work without a pointer.
- **Motion:** respect `prefers-reduced-motion` and avoid unnecessary animation.
- **Languages:** set the correct page language for English, 日本語 and 简体中文.
- **Images and media:** provide alt text for informative images and translated alt text in all three locales. Decorative images use empty alt text.

## Known barriers

This project is maintained by volunteers. Known gaps are tracked in documentation issues with the **Accessibility barrier** kind. Current items to improve include:

- Automated Lighthouse checks do not catch every barrier. Manual keyboard and screen reader spot checks are still needed.
- Some third-party pages linked from the docs may not meet the same standards.
- Machine translation and AI-assisted translation drafts must be reviewed by people before release.

If you find a barrier not listed here, please report it.

## How to report an accessibility issue

Use the [documentation issue form](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/issues/new/choose) and choose **Accessibility barrier** as the kind.

Please include:

- The page, file or workflow where you found the barrier.
- What you were trying to do.
- What you expected and what happened instead.
- The browser, assistive technology and operating system you used, if relevant.
- A screenshot or recording if that helps, with personal data removed.

Accessibility reports are treated as important bugs, not feature requests.

## Testing we do

- Lighthouse CI runs on every pull request with accessibility budgets.
- Markdown lint checks heading structure and link text patterns.
- Manual checks cover keyboard navigation, focus visibility, zoom up to 200 percent, light and dark themes, and a quick pass with a screen reader before releases.

## Contributing

Accessibility fixes are very welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md), open an issue first for larger changes, and include before and after evidence when you can. For urgent barriers that involve personal safety, use [SECURITY.md](SECURITY.md) instead.
