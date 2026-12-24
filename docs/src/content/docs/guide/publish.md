---
title: Publish and share
description: Current export options and the planned Publish dialog for direct and pull request modes.
---
Publishing is being built in phases. This page describes what works today and the flow planned for the export and publish phase.

## Current state

- Project backups download as `.nocturne.json` from the project menu and can be imported on another browser.
- The theme studio downloads the active card as Dusk and Paper SVG files with custom tokens.
- The Export and Publish buttons in the top bar are placeholders until the export phase lands.

## Planned publish flow

The Publish dialog will take a fine-grained GitHub token with contents write access for one repository. It will show a per-file report before committing and never persist the token to localStorage.

### Direct mode

Direct mode commits generated SVG files and config to the selected branch. It is the simplest path for repositories without branch protection.

### Pull request mode

Pull request mode creates a branch and a pull request, then reports changed files and the pull request link. It is recommended for repositories with protected branches or required reviews. The token stays in memory and is cleared when the tab closes.

## Token safety

No token is requested by the editor today. When publishing lands, tokens will stay in memory or sessionStorage only, be sent only to `api.github.com`, and never appear in logs, URLs, exports or share links.

## Related guides

- [Themes and typography](themes/)
- [Action and CLI](action/)
- [FAQ](faq/)
