/**
 * Copyright 2026 Circle Internet Group, Inc.  All rights reserved.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * SPDX-License-Identifier: Apache-2.0
 */

import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/payout/route";

const depositor = "0x1111111111111111111111111111111111111111";
const signer = "0x2222222222222222222222222222222222222222";
const recipient = "0x3333333333333333333333333333333333333333";
const insert = vi.fn();
const adapter = { kind: "circle-wallets-adapter" };
const { createAdapter, unifiedBalance } = vi.hoisted(() => ({
  createAdapter: vi.fn(),
  unifiedBalance: {
    getBalances: vi.fn(),
    addDelegate: vi.fn(),
    estimateSpend: vi.fn(),
    spend: vi.fn(),
  },
}));

vi.mock("server-only", () => ({}));
vi.mock("@circle-fin/app-kit", () => ({
  AppKit: class {
    unifiedBalance = unifiedBalance;
  },
}));
vi.mock("@circle-fin/adapter-circle-wallets", () => ({
  createCircleWalletsAdapter: createAdapter,
}));
vi.mock("@/lib/circle/developer-controlled-wallets-client", () => ({}));
vi.mock("@/lib/circle/app-kit-send", () => ({}));
vi.mock("@/lib/circle/gateway-sdk", () => ({
  GATEWAY_WALLET_ADDRESS: "0x4444444444444444444444444444444444444444",
  getUsdcBalance: async () => BigInt(0),
  PollingTimeoutError: class extends Error {},
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }) },
    from(table: string) {
      if (table === "wallets") {
        const data = [
          { address: depositor, blockchain: "ARC-TESTNET", type: "wallet" },
          { address: signer, blockchain: "ARC-TESTNET", type: "gateway_signer" },
        ];
        return { select: () => ({ eq: async () => ({ data }) }) };
      }
      if (table !== "transactions") throw new Error("Unexpected table: " + table);
      return {
        select() { return this; },
        eq() { return this; },
        in: async () => ({ data: [{ sender_address: depositor }] }),
        insert,
      };
    },
  }),
}));

beforeEach(() => {
  vi.stubEnv("CIRCLE_API_KEY", "test-api-key");
  vi.stubEnv("CIRCLE_ENTITY_SECRET", "test-entity-secret");
  createAdapter.mockReturnValue(adapter);
  unifiedBalance.getBalances.mockResolvedValue({
    breakdown: [{
      depositor,
      breakdown: [{ chain: "Arc_Testnet", confirmedBalance: "4.018088" }],
    }],
  });
  unifiedBalance.spend.mockResolvedValue({ transferId: "transfer-123" });
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

function payout(amount: string) {
  return POST(new NextRequest("https://fintech.example.com/api/payout", {
    method: "POST",
    body: JSON.stringify({
      sourceType: "gateway",
      destinationChain: "arcTestnet",
      recipientAddress: recipient,
      amount,
    }),
  }));
}

it("spends the depositor's Arc USDC through the Gateway signer", async () => {
  const response = await payout("0.002");
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    success: true,
    txId: "transfer-123",
    routing: { strategy: "gateway", destinationChain: "arcTestnet" },
  });

  expect(createAdapter).toHaveBeenCalledWith({
    apiKey: "test-api-key",
    entitySecret: "test-entity-secret",
  });
  expect(unifiedBalance.getBalances).toHaveBeenCalledExactlyOnceWith({
    token: "USDC",
    sources: [{ address: depositor }, { address: signer }],
    networkType: "testnet",
    includePending: true,
  });
  expect(unifiedBalance.addDelegate).toHaveBeenCalledExactlyOnceWith({
    from: { adapter, address: depositor, chain: "Arc_Testnet" },
    delegateAddress: signer,
    token: "USDC",
  });

  const payment = {
    token: "USDC",
    amount: "0.002",
    from: [{
      adapter,
      address: signer,
      sourceAccount: depositor,
      allocations: [{ amount: "0.002", chain: "Arc_Testnet" }],
    }],
    to: { chain: "Arc_Testnet", recipientAddress: recipient, useForwarder: true },
  };
  expect(unifiedBalance.estimateSpend).toHaveBeenCalledExactlyOnceWith(payment);
  expect(unifiedBalance.spend).toHaveBeenCalledExactlyOnceWith(payment);
  expect(unifiedBalance.estimateSpend).toHaveBeenCalledBefore(unifiedBalance.spend);
  expect(insert).toHaveBeenCalledExactlyOnceWith([
    expect.objectContaining({
      sender_address: depositor,
      recipient_address: recipient,
      circle_transaction_id: "transfer-123",
      status: "PENDING",
    }),
  ]);
});

it("stops before delegation or spending when confirmed USDC is insufficient", async () => {
  const response = await payout("4.018089");
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: "Insufficient Gateway balance" });
  expect(unifiedBalance.addDelegate).not.toHaveBeenCalled();
  expect(unifiedBalance.estimateSpend).not.toHaveBeenCalled();
  expect(unifiedBalance.spend).not.toHaveBeenCalled();
  expect(insert).not.toHaveBeenCalled();
});
