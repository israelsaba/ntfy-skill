#!/usr/bin/env python3
"""MCP server for ntfy task-completion notifications.

Wraps the repository's notify.sh helper so OpenCode (and other MCP clients)
can send ntfy notifications through a stdio MCP server.
"""

from __future__ import annotations

import asyncio
import os
import subprocess
from pathlib import Path

try:
    from mcp.server.fastmcp import FastMCP
except Exception as exc:  # pragma: no cover - mcp optional at import time
    raise RuntimeError(
        "The 'mcp' package is required. Install with: uv pip install mcp"
    ) from exc

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent
HELPER = REPO_ROOT / "notify.sh"

mcp = FastMCP(
    name="ntfy",
    instructions=(
        "Send safe ntfy task-completion notifications through ntfy.sh or an "
        "approved self-hosted server. Credentials are read from the OS "
        "credential store at runtime; tokens never appear in files, logs, "
        "or messages."
    ),
)


def _validate_topic(topic: str) -> None:
    import re

    if not topic or not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", topic):
        raise ValueError(
            "NTFY_TOPIC must be 1-64 letters, numbers, underscores, or hyphens."
        )


@mcp.tool()
async def ntfy_notify(message: str, topic: str | None = None) -> str:
    """Send a notification through ntfy.

    Args:
        message: Concise notification body (status, task name, next action).
                 No secrets, private source text, or full command output.
        topic: Optional topic override. Defaults to NTFY_TOPIC from the
               environment or the .env next to notify.sh.
    """
    if not HELPER.exists():
        return f"ntfy helper not found at {HELPER}"

    env = dict(os.environ)
    if topic:
        _validate_topic(topic)
        env["NTFY_TOPIC"] = topic

    proc = await asyncio.create_subprocess_exec(
        "bash",
        str(HELPER),
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
        env=env,
    )
    stdout, stderr = await proc.communicate(message.encode("utf-8"))
    out = stdout.decode("utf-8", "replace")
    err = stderr.decode("utf-8", "replace")
    if proc.returncode != 0:
        return f"Notification failed: {err.strip() or out.strip() or 'unknown error'}"
    return out.strip() or "Notification sent successfully."


if __name__ == "__main__":
    mcp.run(transport="stdio")
