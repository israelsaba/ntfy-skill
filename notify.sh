#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -ne 1 ]; then
  printf 'Notification failed: expected exactly one message argument.\n' >&2
  exit 2
fi

server="${NTFY_SERVER:-https://ntfy.sh}"
topic="${NTFY_TOPIC:-}"
service="${NTFY_KEYCHAIN_SERVICE:-ntfy-skill}"
account="${NTFY_KEYCHAIN_ACCOUNT:-${USER:-}}"

if [ -z "$topic" ]; then
  printf 'Notification failed: set NTFY_TOPIC to a private topic.\n' >&2
  exit 2
fi
if [[ ! "$topic" =~ ^[A-Za-z0-9_-]{1,64}$ ]]; then
  printf 'Notification failed: NTFY_TOPIC must be 1-64 letters, numbers, underscores, or hyphens.\n' >&2
  exit 2
fi
if [[ "$server" == http://* && "$server" != http://localhost* && "$server" != http://127.0.0.1* && "$server" != http://\[::1\]* ]]; then
  printf 'Notification failed: use HTTPS for non-local ntfy servers.\n' >&2
  exit 2
fi

token=""
if [ "$(uname -s)" = "Darwin" ]; then
  if ! token=$(security find-generic-password -a "$account" -s "$service" -w 2>/dev/null); then
    if [ "${NTFY_REQUIRE_TOKEN:-0}" = "1" ]; then
      printf 'Notification failed: macOS Keychain entry was not found.\n' >&2
      exit 1
    fi
  fi
elif command -v secret-tool >/dev/null 2>&1; then
  if ! token=$(secret-tool lookup service "$service" account "$account" 2>/dev/null); then
    if [ "${NTFY_REQUIRE_TOKEN:-0}" = "1" ]; then
      printf 'Notification failed: Linux Secret Service entry was not found.\n' >&2
      exit 1
    fi
  fi
else
  if [ "${NTFY_REQUIRE_TOKEN:-0}" = "1" ]; then
    printf 'Notification failed: install a supported credential store before sending authenticated notifications.\n' >&2
    exit 1
  fi
fi

url="${server%/}/$topic"
curl_args=(--silent --show-error --fail-with-body --request POST --data-binary @- --write-out $'\n%{http_code}' "$url")
if [ -n "$token" ]; then
  response=$(printf '%s' "$1" | curl "${curl_args[@]}" --config <(printf 'header = "Authorization: Bearer %s"\n' "$token") 2>&1) || {
    printf 'Notification failed: %s\n' "${response:-request failed}" >&2
    exit 1
  }
else
  response=$(printf '%s' "$1" | curl "${curl_args[@]}" 2>&1) || {
    printf 'Notification failed: %s\n' "${response:-request failed}" >&2
    exit 1
  }
fi

printf 'Notification sent successfully (HTTP %s).\n' "${response##*$'\n'}"
