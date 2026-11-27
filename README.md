---
type: knowledge_bundle_index
title: ntfy Agent Skill
description: An Agent Skill for safe task-completion notifications through ntfy.sh or an approved self-hosted ntfy server.
tags:
  [
    agent-skills,
    ntfy,
    notifications,
    keychain,
    secret-management,
    task-automation,
  ]
timestamp: 2026-08-19T00:00:00-03:00
---

# ntfy Agent Skill

```
             /$$      /$$$$$$                           /$$       /$$ /$$ /$$
            | $$     /$$__  $$                         | $$      |__/| $$| $$
 /$$$$$$$  /$$$$$$  | $$  \__//$$   /$$        /$$$$$$$| $$   /$$ /$$| $$| $$
| $$__  $$|_  $$_/  | $$$$   | $$  | $$       /$$_____/| $$  /$$/| $$| $$| $$
| $$  \ $$  | $$    | $$_/   | $$  | $$      |  $$$$$$ | $$$$$$/ | $$| $$| $$
| $$  | $$  | $$ /$$| $$     | $$  | $$       \____  $$| $$_  $$ | $$| $$| $$
| $$  | $$  |  $$$$/| $$     |  $$$$$$$       /$$$$$$$/| $$ \  $$| $$| $$| $$
|__/  |__/   \___/  |__/      \____  $$      |_______/ |__/  \__/|__/|__/|__/
                              /$$  | $$
                             |  $$$$$$/
                              \______/
```
![CI](https://github.com/israelsaba/ntfy-skill/actions/workflows/ci.yml/badge.svg)
![CodeQL](https://github.com/israelsaba/ntfy-skill/actions/workflows/codeql.yml/badge.svg)
![OpenCode V2](https://img.shields.io/badge/OpenCode-V2%20Compatible-blue.svg)
![Release](https://img.shields.io/github/v/release/israelsaba/ntfy-skill)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)
![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)

This repository publishes the `ntfy` Agent Skill. It helps agents forecast task duration, decide when a notification is useful, and send completion, failure, or blocked-state updates through ntfy without putting tokens in files, prompts, logs, URLs, or messages.

The default server is `https://ntfy.sh`. Users may choose an approved self-hosted HTTPS server and may use anonymous publishing only when that server explicitly permits it.

## Install The Skill

Copy the full repository directory so the skill and platform helpers remain together:

```bash
git clone --depth 1 https://github.com/israelsaba/ntfy-skill.git
mkdir -p ~/.config/opencode/skills/ntfy
cp -R ntfy-skill/. ~/.config/opencode/skills/ntfy/
```

The same directory can be copied to `~/.hermes/skills/ntfy/`, `~/.claude/skills/ntfy/`, or `~/.codex/skills/ntfy/`. Start a new agent session after installation.

## Safe Permissions

The skill needs outbound HTTPS access only to the approved ntfy server, read access to the named OS credential-store entry, and no broad filesystem, browser, or elevated permissions. Allow the helper to read only the configured token at runtime. Do not grant an agent permission to read arbitrary keychain entries, print secrets, or write notification credentials to files.

## Configure Credentials Safely

The skill defaults to the ntfy cloud at `https://ntfy.sh` and requires a user-selected topic. Store tokens in the operating system credential store:

- macOS Keychain: `security add-generic-password -U -a "$USER" -s ntfy-skill -w`
- Linux Secret Service: `secret-tool store --label="ntfy skill token" service ntfy-skill account "$USER"`
- Windows: PowerShell SecretManagement with SecretStore or an approved Windows Credential Manager integration

The skill checks service names, server transport, topic shape, token scope, and response codes. It refuses unsafe plaintext or insecure-HTTP fallbacks unless the user explicitly accepts a local-only exception. Read [SKILL.md](SKILL.md) for the complete setup and troubleshooting sequence.

## Duration-Based Notifications

Before a task begins, the agent must estimate duration from its stages. If the forecast exceeds 30 seconds, or uncertainty makes that likely, it enables a notification plan. It sends only useful completion, failure, or blocked updates unless progress messages were requested.

```text
Forecast: about 45 seconds. Stages: research 20s, implementation 15s, verification 10s.
Notification: enabled because the forecast exceeds 30 seconds.
```

## Local Helpers

- `notify.sh` reads macOS Keychain or Linux Secret Service credentials at runtime.
- `notify.ps1` reads a PowerShell SecretManagement secret on Windows.
- Both support `NTFY_SERVER`, `NTFY_TOPIC`, and a token-required mode.
- Neither helper prints the token or downloads remote code.

## Contributing

Contributions are welcome through pull requests. Preserve fail-closed credential handling, explain the user benefit, test the relevant platform, and describe the duration-gate and failure checks performed. Discuss larger changes in an issue before opening a PR.

Use issues for reproducible notification failures, credential-store problems, platform compatibility, unclear guidance, and focused proposals. Include the skill version or commit, agent and version, operating system, server type, expected behavior, actual behavior, and redacted reproduction steps. Never post tokens, private topics, credentials, or private server details publicly; follow [SECURITY.md](SECURITY.md).

## Releases

Stable releases use `vMAJOR.MINOR.PATCH` tags and GitHub release notes. Install a reviewed release or commit when reproducibility matters.

## Sources

| Source                                                                                                               | Claim supported                                                                 |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [ntfy publishing documentation](https://docs.ntfy.sh/publish/)                                                       | HTTP publishing, topic security, tokens, authentication, and HTTPS requirements |
| [ntfy installation documentation](https://docs.ntfy.sh/install/)                                                     | ntfy CLI, server, and client installation options                               |
| [Microsoft SecretManagement](https://learn.microsoft.com/en-us/powershell/utility-modules/secretmanagement/overview) | Windows secret-vault workflow                                                   |
| [OpenCode skills documentation](https://opencode.ai/docs/skills/)                                                    | Agent skill discovery and `SKILL.md` conventions                                |

## License

MIT. See [LICENSE](LICENSE).
