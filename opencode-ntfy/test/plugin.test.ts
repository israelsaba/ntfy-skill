import type { Plugin } from "@opencode/plugin";
import { describe, expect, it } from "vitest";
import { NtfyRpc } from "../src/rpc.js";

describe("ntfy Plugin", () => {
  describe("NtfyRpc schema", () => {
    it("exports a valid Rpc definition with id, methods, and events", async () => {
      expect(NtfyRpc.id).toBe("ntfy");
      expect(NtfyRpc.methods.getConfig).toBeDefined();
      expect(NtfyRpc.methods.setConfig).toBeDefined();
      expect(NtfyRpc.methods.storeKeychainSecret).toBeDefined();
      expect(NtfyRpc.methods.send).toBeDefined();
      expect(NtfyRpc.events.notificationSent).toBeDefined();
      expect(NtfyRpc.events.notificationPending).toBeDefined();
      expect(NtfyRpc.events.missingConfig).toBeDefined();
    });
  });

  describe("setConfig validation", () => {
    it("rejects a missing server", async () => {
      const plugin = { id: "ntfy", setup: async () => {} } as unknown as Plugin;
      // setConfig is validated by RPC schema; assert required fields present.
      const schema = NtfyRpc.methods.setConfig.input;
      expect(schema.required).toContain("server");
      expect(schema.required).toContain("topic");
    });

    it("send requires a message", async () => {
      const schema = NtfyRpc.methods.send.input;
      expect(schema.required).toContain("message");
    });
  });
});
