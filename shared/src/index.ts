/**
 * Contract shared by the app and the Worker: categories and the /parse API shape.
 * Categories are stored as stable English keys; labels are shown in the user's language.
 */
import { z } from "zod";

export const CATEGORY_KEYS = [
  "groceries",
  "vegetables_fruits",
  "milk",
  "house_help",
  "bills",
  "rent",
  "transport",
  "medical",
  "education",
  "pooja_festival",
  "functions_gifts",
  "clothes",
  "eating_out",
  "income",
  "other",
] as const;

export type CategoryKey = (typeof CATEGORY_KEYS)[number];

/** Telugu labels plus English hints the parser prompt uses to choose a category. */
export const CATEGORIES: Record<CategoryKey, { te: string; en: string; hint: string }> = {
  groceries: { te: "కిరాణా", en: "Groceries", hint: "rice, dal, oil, provisions, kirana, drinking water cans" },
  vegetables_fruits: { te: "కూరగాయలు, పండ్లు", en: "Vegetables & fruits", hint: "vegetables, fruits, leafy greens" },
  milk: { te: "పాలు", en: "Milk", hint: "milk, curd, monthly milk bill" },
  house_help: { te: "పనిమనిషి", en: "House help", hint: "maid salary or advance, cook, watchman, washing" },
  bills: { te: "బిల్లులు", en: "Bills", hint: "electricity, water, gas cylinder, phone/TV recharge, internet" },
  rent: { te: "అద్దె", en: "Rent", hint: "house rent paid" },
  transport: { te: "ప్రయాణం", en: "Transport", hint: "auto, bus, cab, train, petrol, diesel" },
  medical: { te: "వైద్యం", en: "Medical", hint: "medicines, doctor fees, tests, hospital" },
  education: { te: "చదువు", en: "Education", hint: "school/tuition fees, books, stationery" },
  pooja_festival: { te: "పూజ, పండుగలు", en: "Pooja & festivals", hint: "temple, hundi, flowers for pooja, festival items" },
  functions_gifts: { te: "శుభకార్యాలు, కానుకలు", en: "Functions & gifts", hint: "wedding/function gifts (chadivimpulu), presents" },
  clothes: { te: "బట్టలు", en: "Clothes", hint: "clothes, sarees, tailoring" },
  eating_out: { te: "బయట తిండి", en: "Eating out", hint: "hotel, tiffin outside, snacks bought outside" },
  income: { te: "ఆదాయం", en: "Money received", hint: "money received: from children, rent received, pension, interest" },
  other: { te: "ఇతర", en: "Other", hint: "anything that does not clearly fit" },
};

export const TransactionSchema = z.object({
  type: z.enum(["expense", "income"]),
  amount: z.number(),
  category: z.enum(CATEGORY_KEYS),
  /** Short item name in the speaker's own language and script, e.g. "పాలు". */
  item: z.string(),
  /** YYYY-MM-DD, resolved against the device's local date. */
  date: z.string(),
});
export type Transaction = z.infer<typeof TransactionSchema>;

/** What POST /parse returns. Empty list = nothing with an amount was said. */
export const ParseOutputSchema = z.object({
  transactions: z.array(TransactionSchema),
});
export type ParseOutput = z.infer<typeof ParseOutputSchema>;

/** POST /parse request body sent by the app. */
export const ParseRequestSchema = z.object({
  text: z.string().min(1).max(500),
  /** Device-local date (YYYY-MM-DD) so "yesterday" resolves in the user's time zone. */
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  lang: z.literal("te").default("te"),
});
export type ParseRequest = z.infer<typeof ParseRequestSchema>;
