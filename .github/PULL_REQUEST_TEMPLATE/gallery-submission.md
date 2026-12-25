## Gallery submission

Use this checklist when adding a card to `gallery/templates.json`.

- [ ] One entry added to `gallery/templates.json` with a unique kebab-case slug.
- [ ] Title, description, author, author URL, license and category are complete and accurate.
- [ ] Entry uses either a built-in `template` id or a self-contained `doc` validated by the schema.
- [ ] No personal data, contact details, embedded images, scripts or external references are inside the card document.
- [ ] `npm run gallery:check` passes locally.
- [ ] I have the right to share this design under the listed license.

Maintainer review: check metadata, license, safety and visual quality in Dusk and Paper before merging. Remove entries that break these rules.

## Checklist

- [ ] My pull request title follows Conventional Commits (`type(scope): summary`).
- [ ] No secrets, tokens or private data are included.
