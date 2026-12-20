# OpenCode Usage Tools

## Development

- Run `node --test test.cjs` from the repository root. No build or dependency install is needed. Tests mock Desktop and run file operations in an isolated temporary directory. Never use a real global `AGENTS.md` or live credentials in tests.
- Desktop loads `gui/plugin.toml` through the `./gui-experimental` export. Register tools in `gui/init.js`. Keep shared navigation in `gui/core/settings.js` and each tool's UI and logic in its own `gui/tools/<id>/` folder.
- Keep the `usage-bar` manifest ID and `preferences` store stable for upgrades. Test saved preferences when changing settings. Match the package, manifest and Codex client versions.
- `preview.html` simulates the bottom bar. To test the actual plugin on Windows, copy the contents of `gui/` and both license notices into `%APPDATA%\rune-opencode.stable\plugins\opencode-usage-tools\` in a test profile. Avoid duplicate installations. Restart Desktop and check both settings tabs.

## Boundaries

- Quotas always use local accounts. Git follows the active chat's server. Only local projects scan direct child repositories.
- Behavior reads the local global instructions on demand. Send drafts through stdin only. Preserve external edits, encoding and line endings. Never log file contents, credentials, process output or raw service errors.
- Maintain documentation in English. Add UI strings to `gui/locales/en.json` and `es.json`, keeping `{{variables}}` intact. Other locales fall back to English. `catalogs.ps1` refreshes catalogs from Desktop and remote sources; skip it for routine changes.
- Keep one English documentation page per tool in `docs/`, linked from the README. When adding, editing, renaming, or removing a tool, create, review and update, rename, or delete its page and README link as appropriate. Document how the tool works for users. Add a short implementation overview only when it helps maintain a complex tool.

## GitHub

- Use a branch and pull request for protected `main`. Use an account authorized to maintain the repository, and do not approve your own pull request from another account.
- Before pushing a finished change, update **Unreleased** in `CHANGELOG.md` once and include the entry in the PR.
