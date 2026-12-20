<div align="center">

<img src="docs/icon.svg" width="62" height="62" alt="">

# OpenCode Usage Tools

Track Git and AI usage, and edit global instructions in OpenCode Desktop.

[**Install**](#installation) · [Settings](docs/configuration.md) · [Changelog](CHANGELOG.md) · [Report an issue](https://github.com/Jairobbp98/opencode-usage-tools/issues)

<img src="docs/usage-tools.svg" width="900" alt="Usage Tools showing the global AGENTS.md editor above a bottom bar with the active Git branch and sample Codex, Claude and Go quotas.">

</div>

## Tools

- **Usage Bottom Bar** — See your branch, latest commit, pending changes and AI limits. Open a provider to check reset times or refresh its usage.
- **Behavior** — Edit your global `AGENTS.md` in **Settings → Usage Tools**. Review changes before saving.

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

Provider icons: [OpenCode](OPENCODE-LICENSE) · Base translations: [OpenCode Rune](RUNE-LICENSE)
