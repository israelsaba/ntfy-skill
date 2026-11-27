import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Plugin } from "@opencode/plugin";
import type { RpcRegistration } from "@opencode/plugin/promise/rpc";
import type { NtfyConfig } from "./rpc.js";
import { NtfyRpc } from "./rpc.js";

const DEFAULT_SERVER = "https://ntfy.sh";
const KEYCHAIN_SERVICE = "ntfy-skill";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Set once during setup; typed explicitly so RPC handlers can emit events.
let registration: RpcRegistration<typeof NtfyRpc>;

function helperPath(): string {
  // __dirname is opencode-ntfy/dist after compilation, so
  // "../../notify.sh" resolves to the ntfy-skill repo root helper.
  return join(__dirname, "../../notify.sh");
}

function isHttp(url: string): boolean {
  return /^https?:\/\//.test(url);
}

function isLocalHttp(url: string): boolean {
  return (
    url === "http://localhost" ||
    url === "http://127.0.0.1" ||
    url === "http://[::1]" ||
    url.startsWith("http://localhost:") ||
    url.startsWith("http://127.0.0.1:") ||
    url.startsWith("http://[::1]:")
  );
}

function topicValid(topic: string): boolean {
  return /^[A-Za-z0-9_-]{1,64}$/.test(topic);
}

async function readStoredConfig(
  ctx: Plugin.Context,
): Promise<NtfyConfig | undefined> {
  const saved = (await ctx.storage.get("ntfy_config")) as
    | NtfyConfig
    | undefined;
  if (!saved) return undefined;
  return {
    server: saved.server || DEFAULT_SERVER,
    topic: saved.topic,
    requireToken: saved.requireToken ?? true,
  };
}

async function storeKeychainSecret(
  service: string,
  secret: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn("/usr/bin/security", [
      "add-generic-password",
      "-U",
      "-a",
      process.env.USER || "",
      "-s",
      service,
      "-w",
      secret,
    ]);
    proc.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Failed to store Keychain secret (exit ${code})`));
    });
    proc.on("error", (err) => reject(err));
  });
}

async function sendNotification(
  input: { message: string; topic?: string; server?: string },
  ctx: Plugin.Context,
): Promise<{ ok: boolean; httpCode?: number; error?: string }> {
  const config = await readStoredConfig(ctx);
  const topic = input.topic || config?.topic;
  const server = input.server || config?.server || DEFAULT_SERVER;
  const requireToken = config?.requireToken ?? true;

  if (!topic || !topicValid(topic)) {
    const error =
      "ntfy topic is not configured. Run /ntfy setup to set the server, topic, and token.";
    await registration.events.emit("missingConfig", { reason: error });
    await registration.events.emit("notificationSent", {
      ok: false,
      error,
    });
    return { ok: false, error };
  }

  if (
    isHttp(server) &&
    !isLocalHttp(server) &&
    !server.startsWith("https://")
  ) {
    const error = "Use HTTPS for non-local ntfy servers.";
    await registration.events.emit("missingConfig", { reason: error });
    await registration.events.emit("notificationSent", {
      ok: false,
      error,
    });
    return { ok: false, error };
  }

  const env = { ...process.env };
  env.NTFY_SERVER = server.replace(/\/$/, "");
  env.NTFY_TOPIC = topic;
  env.NTFY_KEYCHAIN_SERVICE = KEYCHAIN_SERVICE;
  env.NTFY_KEYCHAIN_ACCOUNT = process.env.USER || "";
  env.NTFY_REQUIRE_TOKEN = requireToken ? "1" : "0";

  const helper = helperPath();
  return new Promise((resolve) => {
    const proc = spawn("bash", [helper], { env });
    let stdout = "";
    let stderr = "";
    proc.stdout?.on("data", (d) => (stdout += d));
    proc.stderr?.on("data", (d) => (stderr += d));
    proc.on("close", (code) => {
      const httpMatch = stdout.match(/HTTP (\d+)/);
      const httpCode = httpMatch ? Number(httpMatch[1]) : undefined;
      const ok = code === 0 && stdout.includes("successfully");
      const error = ok
        ? undefined
        : stderr.trim() || stdout.trim() || "unknown error";
      void registration.events.emit("notificationSent", {
        ok,
        message: input.message,
        httpCode,
        error,
      });
      resolve({ ok, httpCode, error });
    });
    proc.on("error", (err) => {
      void registration.events.emit("notificationSent", {
        ok: false,
        error: err.message,
      });
      resolve({ ok: false, error: err.message });
    });
    proc.stdin?.write(input.message);
    proc.stdin?.end();
  });
}

export default Plugin.define({
  id: "ntfy",
  async setup(ctx: Plugin.Context) {
    registration = await ctx.rpc.register(NtfyRpc, {
      getConfig: async () => {
        const config = await readStoredConfig(ctx);
        return {
          server: config?.server,
          topic: config?.topic,
          requireToken: config?.requireToken,
          configured: Boolean(config?.topic),
        };
      },
      setConfig: async (input) => {
        const { server, topic, requireToken } = input as NtfyConfig & {
          requireToken?: boolean;
        };
        if (!server || !topic || !topicValid(topic)) {
          throw new Error(
            "Invalid ntfy config: server and a valid topic are required.",
          );
        }
        await ctx.storage.set("ntfy_config", {
          server: server.replace(/\/$/, ""),
          topic,
          requireToken: requireToken ?? true,
        });
        return {};
      },
      storeKeychainSecret: async (input) => {
        const { service, secret } = input as {
          service: string;
          secret: string;
        };
        if (!service || !secret) {
          throw new Error("service and secret are required");
        }
        await storeKeychainSecret(service, secret);
        return {};
      },
      send: async (input) => {
        return sendNotification(
          input as { message: string; topic?: string; server?: string },
          ctx,
        );
      },
    });

    // Register the native ntfy_notify tool so agents can send notifications.
    await ctx.tool.transform((editor) => {
      editor.add({
        name: "ntfy_notify",
        description:
          "Send a task-completion, failure, or blocked-state notification through ntfy.",
        input: {
          type: "object",
          properties: {
            message: {
              type: "string",
              description:
                "Concise notification body (status, task name, next action). No secrets.",
            },
            topic: {
              type: "string",
              description:
                "Optional topic override (defaults to the configured ntfy topic).",
            },
            server: {
              type: "string",
              description:
                "Optional server override (defaults to the configured ntfy server).",
            },
          },
          required: ["message"],
          additionalProperties: false,
        },
        execute: async (input, toolCtx) => {
          const { message, topic, server } = input as {
            message: string;
            topic?: string;
            server?: string;
          };

          await ctx.permission.assert({
            sessionID: toolCtx.sessionID,
            action: "ntfy_notify",
            resources: ["notification"],
          });

          const result = await sendNotification(
            { message, topic, server },
            ctx,
          );

          if (!result.ok) {
            throw new Error(
              result.error || "ntfy notification failed to send.",
            );
          }

          return {
            content: `Notification sent successfully${result.httpCode ? ` (HTTP ${result.httpCode})` : ""}.`,
          };
        },
      });
    });
  },
});
