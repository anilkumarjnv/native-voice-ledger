import * as Crypto from "expo-crypto";
import type { SQLiteDatabase } from "expo-sqlite";
import type { Transaction } from "@nvl/shared";

export interface StoredTransaction extends Transaction {
  id: string;
  transcript: string | null;
  created_at: string;
}

export async function insertTransactions(
  db: SQLiteDatabase,
  txs: Transaction[],
  transcript: string,
): Promise<void> {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    for (const t of txs) {
      await db.runAsync(
        `INSERT INTO transactions (id, type, amount, category, item, date, transcript, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        Crypto.randomUUID(), t.type, t.amount, t.category, t.item, t.date, transcript, now,
      );
    }
  });
}

/** Newest first: by date, then by when it was entered. */
export function listSince(
  db: SQLiteDatabase,
  sinceDate: string,
  type: Transaction["type"],
): Promise<StoredTransaction[]> {
  return db.getAllAsync<StoredTransaction>(
    `SELECT * FROM transactions WHERE date >= ? AND type = ? ORDER BY date DESC, created_at DESC`,
    sinceDate,
    type,
  );
}

export interface SourceTotal {
  item: string;
  total: number;
}

/** This month's income per person/source, largest first. month = "YYYY-MM" */
export function incomeBySource(db: SQLiteDatabase, month: string): Promise<SourceTotal[]> {
  return db.getAllAsync<SourceTotal>(
    `SELECT item, SUM(amount) AS total FROM transactions
     WHERE type = 'income' AND substr(date, 1, 7) = ?
     GROUP BY item ORDER BY total DESC`,
    month,
  );
}

export interface MonthTotals {
  spent: number;
  received: number;
}

/** month = "YYYY-MM" */
export async function monthTotals(db: SQLiteDatabase, month: string): Promise<MonthTotals> {
  const row = await db.getFirstAsync<{ spent: number | null; received: number | null }>(
    `SELECT
       SUM(CASE WHEN type = 'expense' THEN amount END) AS spent,
       SUM(CASE WHEN type = 'income' THEN amount END) AS received
     FROM transactions WHERE substr(date, 1, 7) = ?`,
    month,
  );
  return { spent: row?.spent ?? 0, received: row?.received ?? 0 };
}

