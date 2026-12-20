# Behavior

Open **Settings → Usage Tools → Behavior** to edit the global `AGENTS.md` on this computer. It normally loads `~/.config/opencode/AGENTS.md`, or `$XDG_CONFIG_HOME/opencode/AGENTS.md` when `XDG_CONFIG_HOME` is set. Node.js must be available to Desktop as `node`.

## Automatic saving

Edits save about 750 ms after you stop typing. The first save creates the file if it does not exist. Switching settings tabs does not cancel a pending save. You can keep editing while a save is in progress; newer edits are saved afterward.

Wait for **Saved** before closing Desktop. If a write fails, the editor keeps your draft and offers **Retry**.

## Reloading and conflicts

**Reload** reads the current file from disk. When you have unsaved changes, **Discard** asks for confirmation before reloading. It does not undo changes that have already been saved.

If the file changes elsewhere before an autosave, the editor pauses saving and keeps your draft. Copy your edits before discarding and reloading, then merge them into the latest text.

The editor accepts regular UTF-8 files up to 256 KiB and preserves their line endings and UTF-8 byte-order mark. It does not edit project files or send drafts to remote servers. See [OpenCode instructions](https://opencode.ai/docs/rules) for how global rules apply.

To try the editor with sample text, open [`preview.html`](../preview.html) from a local checkout. The demo does not load or save your global instructions.

The local file helper lives in `helpers/agents.ts`. The build embeds its compiled JavaScript in the plugin, so Desktop can launch it with Node.js without installing development dependencies. Drafts are passed to the helper through standard input.
