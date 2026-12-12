import type { Transaction } from "@nvl/shared";

export interface Expected {
  amount: number;
  cats: string[];
  type?: "income" | "expense";
  date?: string;
  /** Any one of these must appear in the item, e.g. who the income came from. */
  item?: string[];
}

export interface CaseScore {
  pass: boolean;
  problems: string[];
  /** Share of returned items written in Telugu script (null when nothing returned). */
  teluguItems: number | null;
}

const TELUGU = /[ఀ-౿]/;

/** A case passes only if every transaction matches: count, amount, category, type and date. */
export function scoreCase(got: Transaction[], expect: Expected[], today: string): CaseScore {
  const problems: string[] = [];
  if (got.length !== expect.length) {
    problems.push(`expected ${expect.length} transaction(s), got ${got.length}`);
  }
  const remaining = [...got];
  for (const e of expect) {
    const idx = remaining.findIndex((t) => t.amount === e.amount);
    if (idx === -1) {
      problems.push(`missing amount ${e.amount}`);
      continue;
    }
    const t = remaining.splice(idx, 1)[0]!;
    if (!e.cats.includes(t.category)) problems.push(`${e.amount}: category ${t.category}, wanted ${e.cats.join("|")}`);
    const wantType = e.type ?? "expense";
    if (t.type !== wantType) problems.push(`${e.amount}: type ${t.type}, wanted ${wantType}`);
    if (e.item && !e.item.some((w) => t.item.includes(w))) problems.push(`${e.amount}: item "${t.item}", wanted ${e.item.join("|")}`);
    const wantDate = e.date ?? today;
    if (t.date !== wantDate) problems.push(`${e.amount}: date ${t.date}, wanted ${wantDate}`);
  }
  const teluguItems = got.length ? got.filter((t) => TELUGU.test(t.item)).length / got.length : null;
  return { pass: problems.length === 0, problems, teluguItems };
}
