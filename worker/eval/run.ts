/**
 * Parser lab: run every fixture through each configured model and compare accuracy, latency and cost.
 *
 *   npm run eval                                  # all models whose keys are available
 *   npm run eval -- anthropic:claude-haiku-5-5    # only the named model(s)
 *
 * Keys come from worker/.dev.vars (ANTHROPIC_API_KEY, OPENAI_API_KEY). Each full run makes one
 * API call per fixture per model: real but tiny spend (well under $0.05 per model).
 */
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { costUsd, parseText, type ParserConfig, type Provider } from "../src/parse";
import { scoreCase, type Expected } from "./score";

interface Fixtures {
  today: string;
  cases: { id: string; text: string; expect: Expected[] }[];
}

const here = dirname(fileURLToPath(import.meta.url));
const fixtures: Fixtures = JSON.parse(readFileSync(join(here, "fixtures.json"), "utf8"));

const DEFAULT_MODELS = ["anthropic:claude-haiku-5-5", "openai:gpt-4o-mini"];
const requested = process.argv.slice(2);
const models = (requested.length ? requested : DEFAULT_MODELS).filter((m) => {
  const provider = m.split(":")[0];
  // Anthropic can also use an `ant auth login` profile, so only skip OpenAI when its key is missing.
  if (provider === "openai" && !process.env.OPENAI_API_KEY) {
    console.log(`skip ${m}: OPENAI_API_KEY not set`);
    return false;
  }
  return true;
});

const summary: Record<string, unknown>[] = [];
const details: Record<string, unknown> = {};

for (const spec of models) {
  const [provider, model] = spec.split(":") as [Provider, string];
  const cfg: ParserConfig = {
    provider,
    model,
    apiKey: provider === "anthropic" ? process.env.ANTHROPIC_API_KEY : process.env.OPENAI_API_KEY,
  };
  console.log(`\n=== ${spec}`);
  let passed = 0;
  let cost = 0;
  let errors = 0;
  const latencies: number[] = [];
  const telugu: number[] = [];
  const rows: unknown[] = [];

  for (const c of fixtures.cases) {
    const start = Date.now();
    try {
      const res = await parseText(c.text, fixtures.today, cfg);
      const ms = Date.now() - start;
      latencies.push(ms);
      cost += costUsd(model, res.usage) ?? 0;
      const s = scoreCase(res.transactions, c.expect, fixtures.today);
      if (s.pass) passed++;
      if (s.teluguItems !== null) telugu.push(s.teluguItems);
      console.log(`${s.pass ? "✓" : "✗"} ${c.id.padEnd(24)} ${String(ms).padStart(5)}ms ${s.problems.join("; ")}`);
      rows.push({ id: c.id, text: c.text, ms, got: res.transactions, ...s });
    } catch (err) {
      errors++;
      const message = err instanceof Error ? err.message : String(err);
      console.log(`! ${c.id.padEnd(24)} ERROR ${message}`);
      rows.push({ id: c.id, text: c.text, error: message });
    }
  }

  latencies.sort((a, b) => a - b);
  const pct = (p: number) => latencies[Math.min(latencies.length - 1, Math.floor(p * latencies.length))] ?? 0;
  const n = fixtures.cases.length;
  summary.push({
    model: spec,
    accuracy: `${passed}/${n} (${Math.round((passed / n) * 100)}%)`,
    errors,
    "telugu items": telugu.length ? `${Math.round((telugu.reduce((a, b) => a + b, 0) / telugu.length) * 100)}%` : "-",
    "p50 ms": pct(0.5),
    "p90 ms": pct(0.9),
    "₹ per 1000 notes": ((cost / Math.max(1, n - errors)) * 1000 * 85).toFixed(2),
  });
  details[spec] = rows;
}

console.log("\n");
console.table(summary);
console.log("Cost uses MODEL_PRICES in src/parse.ts and ₹85/$ — check current pricing before deciding.");

const outDir = join(here, "results");
mkdirSync(outDir, { recursive: true });
const file = join(outDir, `${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
writeFileSync(file, JSON.stringify({ summary, details }, null, 2));
console.log(`Details: ${file}`);
