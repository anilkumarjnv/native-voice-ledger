/**
 * The only cloud piece: POST /parse turns text into transactions.
 * Stateless — stores nothing except a per-device daily counter used to cap cost.
 */
import { ParseRequestSchema } from "@nvl/shared";
import { parseText, type Provider } from "./parse";

export interface Env {
  QUOTA: KVNamespace;
  /** Shared secret baked into the app. Stops casual abuse; the quota is the real cost guard. */
  APP_KEY: string;
  /** "provider:model", e.g. "anthropic:claude-haiku-5-5". */
  PARSER: string;
  DAILY_LIMIT: string;
  ANTHROPIC_API_KEY?: string;
  OPENAI_API_KEY?: string;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });

const DEVICE_ID_RE = /^[A-Za-z0-9-]{8,64}$/;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/health") return json({ ok: true });
    if (url.pathname !== "/parse" || req.method !== "POST") return json({ error: "not_found" }, 404);

    if (req.headers.get("x-app-key") !== env.APP_KEY) return json({ error: "unauthorized" }, 401);
    const deviceId = req.headers.get("x-device-id") ?? "";
    if (!DEVICE_ID_RE.test(deviceId)) return json({ error: "bad_device_id" }, 400);

    let body;
    try {
      body = ParseRequestSchema.parse(await req.json());
    } catch {
      return json({ error: "bad_request" }, 400);
    }

    // Daily quota per device. KV is eventually consistent, so this is a soft cap — fine for cost control.
    const limit = Number(env.DAILY_LIMIT) || 40;
    const quotaKey = `q:${deviceId}:${body.today}`;
    const used = Number((await env.QUOTA.get(quotaKey)) ?? 0);
    if (used >= limit) return json({ error: "daily_limit" }, 429);
    await env.QUOTA.put(quotaKey, String(used + 1), { expirationTtl: 60 * 60 * 48 });

    const [provider, model] = env.PARSER.split(":") as [Provider, string];
    const apiKey = provider === "anthropic" ? env.ANTHROPIC_API_KEY : env.OPENAI_API_KEY;
    try {
      const { transactions } = await parseText(body.text, body.today, { provider, model, apiKey });
      return json({ transactions });
    } catch (err) {
      console.error("parse_failed", err instanceof Error ? err.message : err);
      return json({ error: "parse_failed" }, 502);
    }
  },
};
