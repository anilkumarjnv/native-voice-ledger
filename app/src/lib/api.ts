import * as Crypto from "expo-crypto";
import Storage from "expo-sqlite/kv-store";
import { ParseOutputSchema, type Transaction } from "@nvl/shared";
import { localDate } from "./format";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE ?? "";
const APP_KEY = process.env.EXPO_PUBLIC_APP_KEY ?? "";
const TIMEOUT_MS = 15_000;

export type ParseErrorKind = "network" | "daily_limit" | "failed";

export class ParseError extends Error {
  constructor(readonly kind: ParseErrorKind) {
    super(kind);
  }
}

let deviceIdPromise: Promise<string> | null = null;

/** Random, anonymous, per-install ID. Only used for the daily quota. */
function deviceId(): Promise<string> {
  deviceIdPromise ??= (async () => {
    const existing = await Storage.getItem("device_id");
    if (existing) return existing;
    const id = Crypto.randomUUID();
    await Storage.setItem("device_id", id);
    return id;
  })();
  return deviceIdPromise;
}

/** Telugu text → transactions, via the /parse Worker. */
export async function parseSpeech(text: string): Promise<Transaction[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/parse`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-app-key": APP_KEY,
        "x-device-id": await deviceId(),
      },
      body: JSON.stringify({ text, today: localDate(), lang: "te" }),
      signal: controller.signal,
    });
  } catch {
    throw new ParseError("network");
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 429) throw new ParseError("daily_limit");
  if (!res.ok) throw new ParseError("failed");
  const parsed = ParseOutputSchema.safeParse(await res.json());
  if (!parsed.success) throw new ParseError("failed");
  return parsed.data.transactions;
}
