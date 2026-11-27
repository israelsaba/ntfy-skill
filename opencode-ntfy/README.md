# opencode-ntfy

![CI](https://github.com/israelsaba/ntfy-skill/actions/workflows/ci.yml/badge.svg)
![CodeQL](https://github.com/israelsaba/ntfy-skill/actions/workflows/codeql.yml/badge.svg)
![OpenCode V2](https://img.shields.io/badge/OpenCode-V2%20Compatible-blue.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

Official OpenCode V2 plugin for safe **ntfy** task-completion notifications.

The plugin lets OpenCode agents send completion, failure, or blocked-state
notifications through [ntfy.sh](https://ntfy.sh) or an approved self-hosted
server. Tokens are read from the macOS Keychain at runtime and never appear
in files, prompts, logs, URLs, or messages.

---

## Features

- **Native TUI setup** (`/ntfy setup`): interactively collects the server URL,
  topic, and API token from the user when ntfy is not yet configured, then
  stores the token in the macOS Keychain.
- **Native pending display**: a prompt-footer badge shows `ntfy: N pending`
  while notifications are in flight.
- **`ntfy_notify` tool**: agents send notifications with a concise message and
  optional topic/server overrides.
- **RPC surface**: `getConfig`, `setConfig`, `storeKeychainSecret`, and `send`,
  plus `notificationSent`, `notificationPending`, and `missingConfig` events.
- **Strict subprocess containment**: `notify.sh` is invoked with an array-based
  argument vector (no shell string interpolation).

---

## Installation

### 1. Install the plugin into OpenCode

Place or symlink the repository into your OpenCode plugins directory:

```bash
mkdir -p ~/.config/opencode/plugins/
git clone https://github.com/israelsaba/ntfy-skill.git
ln -s ~/published-skills/ntfy-skill/opencode-ntfy ~/.config/opencode/plugins/ntfy
cd ~/.config/opencode/plugins/ntfy
npm install
npm run build
```

### 2. Register as an MCP server (optional)

Add to `~/.config/opencode/opencode.jsonc`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "ntfy": {
      "type": "local",
      "command": [
        "~/.config/opencode/plugins/ntfy/start-mcp.sh"
      ],
      "enabled": true
    }
  }
}
```

### 3. Configure credentials

Run `/ntfy setup` inside any OpenCode session, or set up manually:

```bash
# macOS Keychain
security add-generic-password -a "$USER" -s ntfy-skill -w

# Topic (hard to guess; on ntfy.sh it acts like a password)
export NTFY_TOPIC=my-private-topic
```

The default server is `https://ntfy.sh`.

---

## Usage

Within any OpenCode session:

```text
/ntfy
/ntfy setup
/ntfy status
```

Agents invoke the `ntfy_notify` tool:

```json
{
  "message": "The research task completed successfully. Report is at ./report.md.",
  "topic": "my-private-topic"
}
```

---

## Development & Testing

```bash
# Install dependencies
npm install

# Build TypeScript to dist/
npm run build

# Run Biome linter and formatter
npm run lint

# Run Vitest test suite
npm test
```

---

## Compatibility

This plugin covers the **OpenCode** harness. The same `ntfy` skill works on
Claude Code, Codex, and Hermes by copying the repository directory into each
agent's skill directory (see the ntfy-skill `SKILL.md` and `README.md`).

---

## License

[MIT](LICENSE) © 2026 Israel Saba
