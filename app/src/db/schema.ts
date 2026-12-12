import type { SQLiteDatabase } from "expo-sqlite";

/**
 * Versioned migrations via PRAGMA user_version. Add a new `if (version < N)` block for each change;
 * never edit a block that has shipped.
 */
const LATEST = 1;

export async function migrate(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  let version = row?.user_version ?? 0;
  if (version >= LATEST) return;

  if (version < 1) {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
        amount REAL NOT NULL CHECK (amount > 0),
        category TEXT NOT NULL,
        item TEXT NOT NULL,
        date TEXT NOT NULL,          -- YYYY-MM-DD, device-local
        transcript TEXT,             -- exactly what was said, kept for corrections and support
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions (date);
    `);
    version = 1;
  }

  await db.execAsync(`PRAGMA user_version = ${version}`);
}
