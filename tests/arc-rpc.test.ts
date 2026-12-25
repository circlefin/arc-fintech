/**
 * Copyright 2026 Circle Internet Group, Inc.  All rights reserved.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 */

import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/lib/circle/developer-controlled-wallets-client", () => ({ circleDeveloperSdk: {} }));

afterEach(() => {
  vi.unstubAllEnvs();
});

it.each([
  [undefined, "https://rpc.testnet.arc.io"],
  ["  ", "https://rpc.testnet.arc.io"],
  ["example-key", "https://rpc.testnet.arc.io/example-key"],
])("resolves the Arc Testnet RPC with key %s", async (key, expected) => {
  vi.resetModules();
  vi.stubEnv("ARC_TESTNET_RPC_KEY", key);
  const { arcTestnet } = await import("@/lib/circle/gateway-sdk");
  expect(arcTestnet.rpcUrls.default.http).toEqual([expected]);
});
