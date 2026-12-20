<div align="center">

<img src="assets/icon.svg" width="62" height="62" alt="">

# OpenCode Usage Tools

Track Git and AI usage, and edit global instructions in OpenCode Desktop.

[**Install**](#installation) · [Tools](#tools) · [Preview](preview.html) · [Changelog](CHANGELOG.md) · [Report an issue](https://github.com/Jairobbp98/opencode-usage-tools/issues)

<img src="assets/usage-tools.svg" width="900" alt="Usage Tools showing the global AGENTS.md editor above a bottom bar with the active Git branch and sample Codex, Claude and Go quotas.">

</div>

## Tools

- [**Usage Bottom Bar**](docs/usage-bottom-bar.md) — See your Git status and AI quotas, check reset times, and refresh usage.
- [**Behavior**](docs/behavior.md) — Edit your global `AGENTS.md` in **Settings → Usage Tools** with automatic saves.

## Installation

With [OpenCode Desktop and the v2 CLI](https://opencode.ai/docs/) installed, run:

```sh
opencode plugin add github:Jairobbp98/opencode-usage-tools
```

Open Desktop and select **Enable** if prompted. Behavior requires Node.js on your `PATH`.

To update:

```sh
opencode plugin update github:Jairobbp98/opencode-usage-tools
```

Upgrading from a manual 1.x installation? Move the old plugin folder outside Desktop's plugins directory before installing via the CLI so only one copy loads. The internal `usage-bar` ID preserves your preferences.

## Development

Use Node.js 22.18 or later and run `npm ci` in the repository root. Edit the TypeScript in `src/`, `helpers/`, `preview/`, and `tests/`.

| Command | What it does |
| --- | --- |
| `npm run build` | Compiles the TypeScript and updates the distributable JavaScript. |
| `npm run dev` | Rebuilds when a TypeScript source or configuration changes. |
| `npm run typecheck` | Checks the plugin, Node.js code, and browser preview without emitting files. |
| `npm test` | Rebuilds and runs the tests against the generated plugin. |
| `npm run check` | Checks that the committed JavaScript matches the TypeScript, then runs the tests. |
| `npm run clean` | Removes local build output in `.build/`. |

Commit the generated JavaScript in `gui/` and `preview/preview.js` with any changes to their TypeScript sources. Keeping it in Git lets Desktop load the plugin directly from GitHub without installing development dependencies or compiling it.

Open `preview.html` from a local checkout in a browser to try Usage Bottom Bar and Behavior with sample data. To test the plugin itself, load the built `gui/` directory in an isolated Desktop profile.

When adding a tool, give it a card in the preview with a short description, a link to its guide, and an isolated sample.

Provider icons: [OpenCode](OPENCODE-LICENSE) · Base translations: [OpenCode Rune](RUNE-LICENSE)
