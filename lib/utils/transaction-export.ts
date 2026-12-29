// SPDX-License-Identifier: Apache-2.0

import type { FullTransaction } from "@/lib/balances/types"
import { shortenAddress } from "@/lib/utils/data-formatters"

export function formatTimestamp(dateString: string | null | undefined) {
  return dateString ? new Date(dateString).toISOString() : ""
}

export function transactionExportRow(tx: FullTransaction) {
  return {
    ID: tx.id,
    Amount: tx.amount || 0,
    Currency: tx.currency,
    Sender: shortenAddress(tx.sender_address || ""),
    Recipient: shortenAddress(tx.recipient_address || ""),
    Status: tx.status || "",
    Type: tx.type || "",
    Blockchain: tx.blockchain || "",
    "Transaction Hash": tx.tx_hash || "",
    "Created At": formatTimestamp(tx.created_at),
    "Updated At": formatTimestamp(tx.updated_at),
  }
}
