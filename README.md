<div align="center">

<img src="assets/icon.svg" width="62" height="62" alt="">

# OpenCode Usage Tools

Track Git and AI usage, and edit global instructions in OpenCode Desktop.

[**Install**](#installation) · [Tools](#tools) · [Changelog](CHANGELOG.md) · [Report an issue](https://github.com/Jairobbp98/opencode-usage-tools/issues)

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

Provider icons: [OpenCode](OPENCODE-LICENSE) · Base translations: [OpenCode Rune](RUNE-LICENSE)
