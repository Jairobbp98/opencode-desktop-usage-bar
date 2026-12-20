# Usage Bottom Bar

The bottom bar shows the current Git branch, latest commit, working tree status, and confirmed AI usage quotas. Open the Git panel for repository details, or select a provider to see its quota windows, reset times, and last refresh. Use the refresh button in that panel to request an update.

## Settings

Open **Settings → Usage Tools → Usage Bottom Bar**, or select the gear in the bottom bar.

| Group | What it controls |
| --- | --- |
| General | Show or hide the bottom bar. |
| Providers | Enable Codex, Claude, and OpenCode Go individually. Only providers with confirmed quotas appear. |
| Appearance | Show or hide progress bars and reset countdowns. Choose used or remaining percentages. |
| Updates | Refresh every 1, 5, 10, or 15 minutes (default: 5). Optionally refresh the responding provider after a successful local turn, at most once a minute. |
| Notifications | Choose whether to warn at 80%, 90%, 95%, or 100% usage. |

## Accounts and Git

Quotas come from local accounts, including in remote chats. A valid `0%` reading appears in the bar. If a refresh fails temporarily, the panel keeps the last reading and lets you retry.

- **Codex** uses the active paid ChatGPT plan in Codex CLI. Free and API-key accounts are hidden.
- **Claude** requires an Anthropic OAuth connection in OpenCode. The token goes only to Anthropic's usage endpoint. API keys do not provide this quota.
- **OpenCode Go** uses the local OpenCode service.
- **Git** uses read-only queries. Local projects require `git` on `PATH`. If the chat folder is outside a repository, the bar checks its direct children and groups multiple repositories in one panel. Remote chats use their server's VCS API.

Open [`preview.html`](../preview.html) to try the bar with sample data in a browser. The preview does not read your Git repositories or accounts.
