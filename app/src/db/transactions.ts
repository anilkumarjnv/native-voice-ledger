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

export function getTransaction(db: SQLiteDatabase, id: string): Promise<StoredTransaction | null> {
  return db.getFirstAsync<StoredTransaction>(`SELECT * FROM transactions WHERE id = ?`, id);
}

/** Fix a wrongly heard entry. The original transcript is kept as is. */
export async function updateTransaction(db: SQLiteDatabase, id: string, t: Transaction): Promise<void> {
  await db.runAsync(
    `UPDATE transactions SET type = ?, amount = ?, category = ?, item = ?, date = ? WHERE id = ?`,
    t.type, t.amount, t.category, t.item, t.date, id,
  );
}

export async function deleteTransaction(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync(`DELETE FROM transactions WHERE id = ?`, id);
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

/**
 * month = "YYYY-MM". With uptoDay, only days 1..uptoDay count: used to compare the month so far
 * with the same part of last month (comparing half a month with a full one would mislead).
 */
export async function monthTotals(db: SQLiteDatabase, month: string, uptoDay = 31): Promise<MonthTotals> {
  const row = await db.getFirstAsync<{ spent: number | null; received: number | null }>(
    `SELECT
       SUM(CASE WHEN type = 'expense' THEN amount END) AS spent,
       SUM(CASE WHEN type = 'income' THEN amount END) AS received
     FROM transactions WHERE substr(date, 1, 7) = ? AND CAST(substr(date, 9, 2) AS INTEGER) <= ?`,
    month,
    uptoDay,
  );
  return { spent: row?.spent ?? 0, received: row?.received ?? 0 };
}


export interface MonthSummary extends MonthTotals {
  /** "YYYY-MM" */
  month: string;
}

/** Every month that has at least one entry, newest first. */
export async function listMonths(db: SQLiteDatabase): Promise<MonthSummary[]> {
  const rows = await db.getAllAsync<{ month: string; spent: number | null; received: number | null }>(
    `SELECT substr(date, 1, 7) AS month,
       SUM(CASE WHEN type = 'expense' THEN amount END) AS spent,
       SUM(CASE WHEN type = 'income' THEN amount END) AS received
     FROM transactions GROUP BY month ORDER BY month DESC`,
  );
  return rows.map((r) => ({ month: r.month, spent: r.spent ?? 0, received: r.received ?? 0 }));
}

export interface CategoryTotal {
  category: Transaction["category"];
  total: number;
}

/** A month's spending per category, largest first. month = "YYYY-MM" */
export function categoryTotals(db: SQLiteDatabase, month: string): Promise<CategoryTotal[]> {
  return db.getAllAsync<CategoryTotal>(
    `SELECT category, SUM(amount) AS total FROM transactions
     WHERE type = 'expense' AND substr(date, 1, 7) = ?
     GROUP BY category ORDER BY total DESC`,
    month,
  );
}

/** All entries of one month, newest first. month = "YYYY-MM" */
export function listMonth(db: SQLiteDatabase, month: string): Promise<StoredTransaction[]> {
  return db.getAllAsync<StoredTransaction>(
    `SELECT * FROM transactions WHERE substr(date, 1, 7) = ? ORDER BY date DESC, created_at DESC`,
    month,
  );
}
