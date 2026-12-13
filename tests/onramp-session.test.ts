/**
 * Copyright 2026 Circle Internet Group, Inc.  All rights reserved.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 */

import { parseOnrampSession } from "@circle-fin/onramp-kit"
import { NextRequest } from "next/server"
import { afterEach, expect, it, vi } from "vitest"
import { SANDBOX_API_BASE_URL, SANDBOX_WIDGET_BASE_URL } from "@/lib/circle/onramp-environment"

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }) },
    from: () => ({
      select() { return this },
      eq() { return this },
      maybeSingle: async () => ({
        data: { address: "0x1111111111111111111111111111111111111111", blockchain: "ARC-TESTNET" },
        error: null,
      }),
    }),
  }),
}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it("mints an Add Funds session the browser kit can parse", async () => {
  vi.stubEnv("CIRCLE_API_KEY", "sandbox-test-key")
  vi.stubEnv("KIT_KEY", undefined)
  vi.stubEnv("ONRAMP_API_BASE_URL", SANDBOX_API_BASE_URL)
  vi.stubEnv("NEXT_PUBLIC_ONRAMP_WIDGET_BASE_URL", SANDBOX_WIDGET_BASE_URL)
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://fintech.example.com")

  // Read the sandbox settings again when the route loads its environment.
  vi.resetModules()
  // Exercise both SDK entry points without contacting Circle.
  const post = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({ data: { sessionToken: "test-session" } })
  )
  vi.stubGlobal("fetch", post)
  const { POST } = await import("@/app/api/onramp/session/route")
  const response = await POST(new NextRequest("https://fintech.example.com/api/onramp/session", {
    method: "POST",
    body: JSON.stringify({ walletId: "wallet-1" }),
  }))

  expect(response.status).toBe(200)
  expect(post).toHaveBeenCalledOnce()
  const [url, init] = post.mock.calls[0]
  expect(new URL(String(url)).origin).toBe(SANDBOX_API_BASE_URL)
  expect(new Headers(init?.headers).get("authorization")).toBe("Bearer sandbox-test-key")
  expect(JSON.parse(String(init?.body))).toMatchObject({
    appUserId: "user-1",
    walletAddress: "0x1111111111111111111111111111111111111111",
    destinationChain: "Arc_Testnet",
    referrerDomain: "fintech.example.com",
  })
  const session = parseOnrampSession(await response.json())
  expect(session.widgetUrl && new URL(session.widgetUrl).origin).toBe(SANDBOX_WIDGET_BASE_URL)
})
