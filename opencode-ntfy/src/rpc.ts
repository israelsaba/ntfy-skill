import { Rpc } from "@opencode/plugin/rpc";

export const NtfyRpc = Rpc.define({
  id: "ntfy",
  methods: {
    getConfig: {
      input: {
        type: "object",
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: {
          server: { type: "string" },
          topic: { type: "string" },
          requireToken: { type: "boolean" },
          configured: { type: "boolean" },
        },
        required: ["configured"],
        additionalProperties: false,
      },
    },
    setConfig: {
      input: {
        type: "object",
        properties: {
          server: { type: "string" },
          topic: { type: "string" },
          requireToken: { type: "boolean" },
        },
        required: ["server", "topic"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        additionalProperties: false,
      },
    },
    storeKeychainSecret: {
      input: {
        type: "object",
        properties: {
          service: { type: "string" },
          secret: { type: "string" },
        },
        required: ["service", "secret"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        additionalProperties: false,
      },
    },
    send: {
      input: {
        type: "object",
        properties: {
          message: { type: "string" },
          topic: { type: "string" },
          server: { type: "string" },
        },
        required: ["message"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: {
          ok: { type: "boolean" },
          httpCode: { type: "number" },
          error: { type: "string" },
        },
        required: ["ok"],
        additionalProperties: false,
      },
    },
  },
  events: {
    notificationSent: {
      schema: {
        type: "object",
        properties: {
          ok: { type: "boolean" },
          message: { type: "string" },
          httpCode: { type: "number" },
          error: { type: "string" },
        },
        required: ["ok"],
        additionalProperties: false,
      },
    },
    notificationPending: {
      schema: {
        type: "object",
        properties: {
          message: { type: "string" },
        },
        required: ["message"],
        additionalProperties: false,
      },
    },
    missingConfig: {
      schema: {
        type: "object",
        properties: {
          reason: { type: "string" },
        },
        required: ["reason"],
        additionalProperties: false,
      },
    },
  },
});

export interface NtfyConfig {
  server: string;
  topic: string;
  requireToken: boolean;
}

export interface NtfySentEvent {
  ok: boolean;
  message?: string;
  httpCode?: number;
  error?: string;
}

export interface NtfyPendingEvent {
  message: string;
}

export interface NtfyMissingConfigEvent {
  reason: string;
}
