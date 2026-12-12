/**
 * Text → transactions. Provider-agnostic: the prompt, schema and clean-up are shared;
 * each provider only differs in how it is called. Used by the Worker and by the eval.
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { z } from "zod";
import { CATEGORIES, CATEGORY_KEYS, TransactionSchema, type Transaction } from "@nvl/shared";

/**
 * What the model returns. It reports how many days ago instead of a calendar date:
 * models get "yesterday" right far more reliably than they do date arithmetic.
 */
export const LlmOutputSchema = z.object({
  transactions: z.array(TransactionSchema.omit({ date: true }).extend({ days_ago: z.number().int() })),
});
export type LlmOutput = z.infer<typeof LlmOutputSchema>;

export type Provider = "anthropic" | "openai";

export interface ParserConfig {
  provider: Provider;
  model: string;
  apiKey?: string;
}

export interface ParseResult {
  transactions: Transaction[];
  usage: { inputTokens: number; outputTokens: number };
}

/** USD per 1M tokens (input, output). Check provider pricing pages before relying on these. */
export const MODEL_PRICES: Record<string, [number, number]> = {
  "claude-haiku-5-5": [0.1, 0.5],
  "gpt-4o-mini": [0.15, 0.6],
};

export function costUsd(model: string, usage: ParseResult["usage"]): number | null {
  const price = MODEL_PRICES[model];
  if (!price) return null;
  return (usage.inputTokens * price[0] + usage.outputTokens * price[1]) / 1_000_000;
}

const categoryList = CATEGORY_KEYS.map((k) => `- ${k}: ${CATEGORIES[k].hint}`).join("\n");

/** Static so it can be cached; the per-request date goes in the user message. */
export const SYSTEM_PROMPT = `You turn what an Indian household member said about money into transactions for a home expense book.

The text comes from speech recognition. It is usually Telugu, may mix in English words (Telugu or Latin script), and may contain recognition mistakes. Infer the intended meaning.

Rules:
- Return one transaction per amount mentioned. "పాలు 60, కూరగాయలు 200" is two transactions.
- amount: a number in rupees. Convert number words, e.g. "మూడు వేలు" = 3000, "రెండు వేల ఐదు వందలు" = 2500, "నూట యాభై" = 150, "పదిహేను వేలు" = 15000.
- type: "income" when money came to the speaker: household money given to them, salary, pension, children sent money, rent received, interest. Otherwise "expense".
  Watch the verb: ఇచ్చారు / ఇచ్చాడు / పంపించారు / వచ్చింది (someone gave me / it came in) = income; ఇచ్చాను / కట్టాను / పెట్టాను (I gave / I paid / I spent) = expense.
- category: exactly one of the keys below. Income always uses "income".
${categoryList}
- item: a short name, in the same language and script the speaker used. Keep English words the speaker said in English as they were.
  For an expense, what it was for (e.g. "పాలు", "ఆటో", "కరెంట్ బిల్లు").
  For income, who or what it came from, so the family can see each source (e.g. "అబ్బాయి", "ఆయన", "అమ్మాయి", "జీతం", "పెన్షన్", "అద్దె"). Use the person's word exactly as said; do not add the purpose.
- days_ago: 0 unless the speaker says when. నిన్న (yesterday) = 1, మొన్న (day before yesterday) = 2, "last week" = 7.
- If no amount is mentioned, or the speaker says nothing was spent, return an empty list. Never invent amounts.`;

export function userMessage(text: string): string {
  return `What was said: ${text}`;
}

export async function parseText(
  text: string,
  today: string,
  cfg: ParserConfig,
): Promise<ParseResult> {
  const raw =
    cfg.provider === "anthropic"
      ? await viaAnthropic(text, cfg)
      : await viaOpenAI(text, cfg);
  return { transactions: normalize(raw.output, today), usage: raw.usage };
}

async function viaAnthropic(text: string, cfg: ParserConfig) {
  // With no apiKey the SDK resolves credentials itself (env var or `ant auth login`).
  const client = new Anthropic(cfg.apiKey ? { apiKey: cfg.apiKey } : {});
  const res = await client.messages.parse({
    model: cfg.model,
    max_tokens: 2000,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userMessage(text) }],
    output_config: { effort: "low", format: zodOutputFormat(LlmOutputSchema) },
  });
  if (res.stop_reason === "refusal") throw new Error("Model declined the request");
  if (!res.parsed_output) throw new Error(`No parsed output (stop_reason: ${res.stop_reason})`);
  return {
    output: res.parsed_output,
    usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens },
  };
}

async function viaOpenAI(text: string, cfg: ParserConfig) {
  const client = new OpenAI({ apiKey: cfg.apiKey });
  const res = await client.chat.completions.parse({
    model: cfg.model,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userMessage(text) },
    ],
    response_format: zodResponseFormat(LlmOutputSchema, "parse_output"),
  });
  const parsed = res.choices[0]?.message.parsed;
  if (!parsed) throw new Error("No parsed output");
  return {
    output: parsed,
    usage: {
      inputTokens: res.usage?.prompt_tokens ?? 0,
      outputTokens: res.usage?.completion_tokens ?? 0,
    },
  };
}

/** Up to two months back; anything else is treated as a misheard date and becomes today. */
const MAX_DAYS_AGO = 62;

export function dateDaysAgo(today: string, daysAgo: number): string {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

/** Never trust the model blindly: drop bad amounts, resolve dates, keep type and category consistent. */
export function normalize(output: LlmOutput, today: string): Transaction[] {
  return output.transactions
    .filter((t) => Number.isFinite(t.amount) && t.amount > 0 && t.amount < 10_000_000)
    .map((t) => {
      const isIncome = t.type === "income" || t.category === "income";
      const category = isIncome ? "income" : t.category;
      const daysAgo = Number.isInteger(t.days_ago) && t.days_ago >= 0 && t.days_ago <= MAX_DAYS_AGO ? t.days_ago : 0;
      const item = t.item.trim().slice(0, 60) || CATEGORIES[category].te;
      return {
        type: isIncome ? "income" : "expense",
        amount: Math.round(t.amount * 100) / 100,
        category,
        item,
        date: dateDaysAgo(today, daysAgo),
      };
    });
}
