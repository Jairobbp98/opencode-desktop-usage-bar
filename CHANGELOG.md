# Changelog

## Unreleased

- Migrated the Desktop plugin, local Behavior helper, preview, and tests to strict TypeScript. The GitHub installation still ships ready-to-load JavaScript.
- Redesigned the browser preview as a two-tool showcase with interactive demos for Usage Bottom Bar and Behavior.

## [2.0.0](https://github.com/Jairobbp98/opencode-usage-tools/releases/tag/v2.0.0)

- Renamed the project to OpenCode Usage Tools and organized settings into Usage Bottom Bar and Behavior.
- Added a local global `AGENTS.md` editor with automatic saving, discard confirmation, and external change detection.
- Made Usage Bottom Bar settings more compact with clearer section headings, and split the documentation into one guide per tool.
- Added a new icon and illustration. Translated the documentation to English and replaced the Windows installer archive with CLI instructions.
- Added the latest local commit hash and subject alongside the branch when space allows. The Git panel shows the full subject on an opaque background.
- Git and quota cards use opaque backgrounds and visible borders. The bar hides providers without confirmed quotas and animates the manual refresh button.
- Updated contributor instructions for testing, plugin loading and releases, and removed the maintainer-specific account requirement.

## [1.2.1](https://github.com/Jairobbp98/opencode-usage-tools/releases/tag/v1.2.1)

- Added repository, branch and remote icons, a clean status check and an amber dot for pending changes.
- Published the first GitHub release with an illustrated README and a Windows archive.

## 1.2.0

- Detect repositories in direct child directories of local projects and list them in a shared panel.

## 1.1.0

- Added Git branch, change status and remote details.
- Added a settings shortcut and configurable refresh intervals.
- Added optional refresh after a successful local response, last update times and manual refresh.

## 1.0.0

- Added Codex, Claude and OpenCode Go usage meters with reset times, Desktop themes and localization.
