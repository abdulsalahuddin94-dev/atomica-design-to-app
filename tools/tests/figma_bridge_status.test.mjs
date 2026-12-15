// The dashboard's Desktop Bridge check (dashboard/figma-tools.mjs): the plugin's websocket is found over IPv4 and IPv6.
import test from "node:test";
import assert from "node:assert/strict";
import { bridgeFromNetstat } from "../../dashboard/figma-tools.mjs";

test("IPv6 connection to figma-console-mcp counts as connected (the plugin connects to [::1])", () => {
  const out = [
    "  TCP    127.0.0.1:9223         0.0.0.0:0              LISTENING       33104",
    "  TCP    [::1]:9223             [::1]:55343            ESTABLISHED     33104",
    "  TCP    [::1]:55343            [::1]:9223             ESTABLISHED     51764",
  ].join("\r\n");
  assert.equal(bridgeFromNetstat(out), true);
});

test("IPv4 connection counts as connected", () => {
  assert.equal(bridgeFromNetstat("  TCP    127.0.0.1:9224   127.0.0.1:60000   ESTABLISHED   1"), true);
});

test("only listening servers, or FigCli's 9222, is not connected", () => {
  const out = [
    "  TCP    127.0.0.1:9222         127.0.0.1:50000        ESTABLISHED     6384",
    "  TCP    127.0.0.1:9223         0.0.0.0:0              LISTENING       33104",
    "  TCP    [::1]:9224             [::]:0                 LISTENING       54696",
  ].join("\n");
  assert.equal(bridgeFromNetstat(out), false);
  assert.equal(bridgeFromNetstat(""), false);
});
