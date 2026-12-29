// SPDX-License-Identifier: Apache-2.0

import { expect, it } from "vitest"
import type { FullTransaction } from "@/lib/balances/types"
import { transactionExportRow } from "@/lib/utils/transaction-export"

it.each(["EURC", "USDC"] as const)("exports the swap sell amount in %s", (currency) => {
  const swap: FullTransaction = {
    id: "swap-1",
    user_id: "user-1",
    amount: 12.5,
    currency,
    type: "SWAP",
    sender_address: "0x1234",
    recipient_address: "0x1234",
    blockchain: "ARC-TESTNET",
    status: "COMPLETE",
    tx_hash: null,
    circle_transaction_id: null,
    created_at: "2026-01-01T00:00:00Z",
  }

  expect(transactionExportRow(swap)).toMatchObject({ Amount: 12.5, Currency: currency })
})
