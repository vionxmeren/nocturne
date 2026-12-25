---
title: Accessibility
description: Accessibility target, writing accessible docs, interface expectations and how to report barriers.
---

The documentation site targets WCAG 2.2 Level AA. Accessibility is part of every change, not a final checklist item.

## Target

- Follow [WCAG 2.2 Level AA](https://www.w3.org/TR/WCAG22/).
- Keep text contrast at 4.5:1 or higher in both light and dark themes.
- Use semantic headings, landmarks, lists and tables.
- Make every menu, link, search field and theme switch work from the keyboard.
- Show visible focus rings and respect `prefers-reduced-motion`.
- Set the correct page language for English, Japanese and Simplified Chinese through Starlight locales.
- Avoid relying on color alone to communicate meaning.

## Writing accessible docs

- Use descriptive link text. Do not write "click here" or paste a bare URL as the link text.
- Keep heading levels in order and never skip a level.
- Write alt text for every informative image and translate it in all three locales. Decorative images use empty alt text.
- Give every fenced code block a language and keep commands complete enough to copy and run.
- Use short sentences, one idea per paragraph and plain words. Expand acronyms on first use.
- Use a header row in every table and keep cells short.

## Interface and theme

The theme uses monochrome tokens for both light and dark modes, keeps Starlight's built-in theme toggle and search working, and provides visible focus styles. Do not remove focus outlines or add motion that cannot be disabled. Check zoom up to 200 percent and include light and dark screenshots for visual pull requests.

## Reporting a barrier

Use the [documentation issue form](https://github.com/vionxmeren/nocturne/issues/new/choose) and choose **Accessibility barrier** as the kind. Include the page or file, what you were trying to do, what you expected, what happened, and the browser or assistive technology you used. Remove personal data from screenshots and logs.

Read [ACCESSIBILITY.md](https://github.com/vionxmeren/nocturne/blob/production/ACCESSIBILITY.md) for goals, known barriers and testing notes. For a security or personal safety emergency, use [SECURITY.md](https://github.com/vionxmeren/nocturne/blob/production/SECURITY.md) instead.

## Testing

- Lighthouse CI runs on every pull request with accessibility budgets.
- Playwright runs axe-core WCAG 2.2 AA scans on the landing page, docs, editor and key dialogs in Chromium across desktop, tablet and phone, plus focused Firefox and WebKit cross-browser checks.
- Markdown lint checks heading structure and link patterns.
- Manual checks cover keyboard navigation, focus visibility, zoom up to 200 percent, light and dark themes, and a screen reader spot check before releases.
