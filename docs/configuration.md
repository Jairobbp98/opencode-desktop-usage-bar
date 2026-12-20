# Settings → Usage Tools

## Usage Bottom Bar

Use the gear in the bottom bar or open Settings directly if the bar is hidden.

| Group | Options |
| --- | --- |
| General | Show or hide the bar. |
| Providers | Toggle Codex, Claude and OpenCode Go individually. |
| Appearance | Show meters and reset times. Choose used or remaining percentages. |
| Updates | Refresh every 1, 5, 10 or 15 minutes (default: 5). Optionally refresh the responding provider after a successful local turn, at most once a minute. |
| Notifications | Warn at 80%, 90%, 95% or 100% usage. |

### Accounts and Git

Quotas always come from local accounts, even in remote chats. The bar only shows enabled providers with confirmed quotas. If a refresh fails temporarily, the panel keeps its last reading and lets you retry.

- **Codex** uses the active paid ChatGPT plan in Codex CLI. Free and API-key accounts are hidden.
- **Claude** requires an Anthropic OAuth connection in OpenCode. The token goes only to Anthropic's usage endpoint. API keys do not provide this quota.
- **OpenCode Go** uses the local OpenCode service.
- **Git** runs read-only queries. Local projects need `git` on `PATH`. Outside a repository, the bar checks direct child folders and groups multiple repositories in one panel. Remote chats use their server's VCS API.

## Behavior

Open **Behavior** to load `~/.config/opencode/AGENTS.md` on this computer. When `XDG_CONFIG_HOME` is set, the path is `$XDG_CONFIG_HOME/opencode/AGENTS.md`. Node.js must be available to Desktop as `node`.

**Save** creates or updates the file. **Discard** asks for confirmation before reloading it. Switching tabs keeps the draft in memory. Save before closing the window. If the file changes elsewhere, copy your draft before reloading and merging the changes.

Only regular UTF-8 files up to 256 KiB are supported. The editor does not send instructions to remote servers or write to project files. See [OpenCode instructions](https://opencode.ai/docs/rules) for how global rules apply.

## Upgrading from 1.x

Keep only one installation. If you installed manually, move the old plugin folder outside Desktop's plugins directory before [installing via the CLI](../README.md#installation). The internal `usage-bar` ID preserves the existing preferences.
