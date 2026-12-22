/**
 * Copyright 2026 Circle Internet Group, Inc.  All rights reserved.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 */

import { formatUnits } from "viem";
import { describe, expect, it, vi } from "vitest";
import { arcTestnet, getUsdcBalance, USDC_ADDRESSES } from "@/lib/circle/gateway-sdk";

vi.mock("@/lib/circle/developer-controlled-wallets-client", () => ({ circleDeveloperSdk: {} }));

const readContract = vi.hoisted(() => vi.fn());
vi.mock("viem", async (importOriginal) => ({
  ...(await importOriginal<typeof import("viem")>()),
  createPublicClient: () => ({ readContract }),
}));

describe("Arc Testnet USDC units", () => {
  it("formats one native USDC using the chain metadata", () => {
    expect(arcTestnet.nativeCurrency.symbol).toBe("USDC");
    const oneUsdc = BigInt("1000000000000000000");
    expect(formatUnits(oneUsdc, arcTestnet.nativeCurrency.decimals)).toBe("1");
  });

  it("keeps balanceOf in six-decimal ERC-20 units", async () => {
    const account = "0x1111111111111111111111111111111111111111";
    readContract.mockResolvedValueOnce(BigInt(1_000_000));

    const balance = await getUsdcBalance(account, "arcTestnet");
    expect(readContract).toHaveBeenCalledWith(expect.objectContaining({
      address: USDC_ADDRESSES.arcTestnet,
      functionName: "balanceOf",
      args: [account],
    }));
    expect(formatUnits(balance, 6)).toBe("1");
  });
});
