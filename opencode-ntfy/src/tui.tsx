import { Plugin } from "@opencode/plugin/tui";
import type {
  NtfyMissingConfigEvent,
  NtfyPendingEvent,
  NtfySentEvent,
} from "./rpc.js";
import { NtfyRpc } from "./rpc.js";

interface PendingNotification {
  message: string;
  at: number;
}

interface NtfyStore {
  pending: PendingNotification[];
}

export default Plugin.define({
  id: "ntfy.tui",
  setup(context) {
    const [store, setStore] = context.storage.store<NtfyStore>("ntfy_tui", {
      initial: {
        pending: [],
      },
    });

    const rpc = context.client.rpc(NtfyRpc);

    // Native display: surface pending notifications in the prompt footer.
    const stopSent = rpc.events.on("notificationSent", (event) => {
      const result = event.data as unknown as NtfySentEvent;
      if (!result.ok) return;
      void setStore((draft) => {
        draft.pending = draft.pending.filter(
          (p) => p.message !== result.message,
        );
      });
    });

    const stopPending = rpc.events.on("notificationPending", (event) => {
      const item = event.data as unknown as NtfyPendingEvent;
      void setStore((draft) => {
        if (!draft.pending.some((p) => p.message === item.message)) {
          draft.pending.push({ message: item.message, at: Date.now() });
        }
      });
    });

    // Native setup: when a notification is attempted without config, prompt
    // the user for the server, topic, and token right inside the TUI.
    const stopMissing = rpc.events.on("missingConfig", async (event) => {
      const missing = event.data as unknown as NtfyMissingConfigEvent;
      const confirmed = await context.ui.dialog.confirm({
        title: "ntfy: Not Configured",
        message: `${missing.reason}\n\nConfigure ntfy now?`,
        label: { confirm: "Set Up", cancel: "Later" },
      });
      if (!confirmed) return;

      await promptSetup(context, rpc);
    });

    // Register unified /ntfy <setup|status> slash command.
    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "ntfy.command",
          title: "ntfy Notifications",
          slash: { name: "ntfy", arguments: true },
          run: async (input?: string) => {
            const sub = input?.trim().toLowerCase();
            if (sub === "status") {
              await promptStatus(context, rpc);
              return;
            }
            // Default: setup.
            await promptSetup(context, rpc);
          },
        },
      ],
    }));

    // Mount pending-notification counter in the prompt footer status slot.
    const stopSlot = context.ui.slot({
      append: "prompt.footer.status",
      render: () => {
        // Read reactively so the footer updates when the queue changes.
        const count = store.pending.length;
        if (count === 0) return null;
        return (
          <text fg={context.theme.text.muted}>{`ntfy: ${count} pending`}</text>
        );
      },
    });

    return () => {
      stopSent();
      stopPending();
      stopMissing();
      stopSlot();
    };
  },
});

async function promptSetup(context: any, rpc: any) {
  const server = await context.ui.dialog.prompt({
    title: "ntfy Server",
    description:
      "The base URL of your ntfy server (defaults to https://ntfy.sh).",
    placeholder: "https://ntfy.sh",
    value: "https://ntfy.sh",
  });
  if (!server) return;

  const topic = await context.ui.dialog.prompt({
    title: "ntfy Topic",
    description:
      "A hard-to-guess topic name. On ntfy.sh the topic works like a password.",
    placeholder: "my-private-topic",
  });
  if (!topic) return;

  const requireToken = await context.ui.dialog.confirm({
    title: "Require Auth Token?",
    message:
      "Does the server require a publishing token? Store it in the macOS Keychain.",
    label: { confirm: "Yes", cancel: "No (anonymous)" },
  });

  await rpc.setConfig({
    server: server.replace(/\/$/, ""),
    topic,
    requireToken: requireToken ?? true,
  });

  if (requireToken ?? true) {
    const secret = await context.ui.dialog.prompt({
      title: "ntfy Publish Token",
      placeholder: "Paste token here (stored in macOS Keychain)...",
    });
    if (secret) {
      await rpc.storeKeychainSecret({ service: "ntfy-skill", secret });
      context.ui.toast.show({
        title: "ntfy",
        message: "Token saved to macOS Keychain",
        variant: "success",
      });
    }
  }

  context.ui.toast.show({
    title: "ntfy",
    message: `Configured ${server}/${topic}`,
    variant: "success",
  });
}

async function promptStatus(context: any, rpc: any) {
  const config = await rpc.getConfig();
  const data = config as {
    server?: string;
    topic?: string;
    configured?: boolean;
  };

  const lines = [
    `Configured: ${data.configured ? "yes" : "no"}`,
    data.server
      ? `Server: ${data.server}`
      : "Server: https://ntfy.sh (default)",
    data.topic ? `Topic: ${data.topic}` : "Topic: not set",
  ];

  await context.ui.dialog.alert({
    title: "ntfy Status",
    message: lines.join("\n"),
  });
}
