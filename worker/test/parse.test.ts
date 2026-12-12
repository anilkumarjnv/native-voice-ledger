import { describe, expect, it } from "vitest";
import { dateDaysAgo, normalize, type LlmOutput } from "../src/parse";
import { scoreCase } from "../eval/score";
import type { Transaction } from "@nvl/shared";

const today = "2026-12-12";
const tx = (over: Partial<Transaction>): Transaction => ({
  type: "expense",
  amount: 60,
  category: "milk",
  item: "పాలు",
  date: today,
  ...over,
});

type LlmTx = LlmOutput["transactions"][number];
const llm = (over: Partial<LlmTx>): LlmTx => ({
  type: "expense",
  amount: 60,
  category: "milk",
  item: "పాలు",
  days_ago: 0,
  ...over,
});

describe("normalize", () => {
  it("drops zero, negative and absurd amounts", () => {
    const out = normalize({ transactions: [llm({ amount: 0 }), llm({ amount: -5 }), llm({ amount: 1e9 }), llm({})] }, today);
    expect(out).toHaveLength(1);
  });

  it("keeps type and category consistent for income", () => {
    expect(normalize({ transactions: [llm({ type: "income", category: "other" })] }, today)[0]).toMatchObject({
      type: "income",
      category: "income",
    });
    expect(normalize({ transactions: [llm({ type: "expense", category: "income" })] }, today)[0]?.type).toBe("income");
  });

  it("turns days_ago into a date and treats nonsense as today", () => {
    const out = normalize({ transactions: [1, 2, -1, 500, 1.5].map((d) => llm({ days_ago: d })) }, today);
    expect(out.map((t) => t.date)).toEqual(["2026-12-11", "2026-12-10", today, today, today]);
  });

  it("crosses month and year boundaries", () => {
    expect(dateDaysAgo("2026-03-01", 1)).toBe("2026-02-28");
    expect(dateDaysAgo("2026-01-01", 2)).toBe("2025-12-30");
  });

  it("falls back to the Telugu category label when the item is blank", () => {
    expect(normalize({ transactions: [llm({ item: "  " })] }, today)[0]?.item).toBe("పాలు");
  });
});

describe("scoreCase", () => {
  it("passes when every transaction matches, in any order", () => {
    const got = [tx({ amount: 200, category: "vegetables_fruits" }), tx({ amount: 60 })];
    const s = scoreCase(got, [{ amount: 60, cats: ["milk"] }, { amount: 200, cats: ["vegetables_fruits"] }], today);
    expect(s).toMatchObject({ pass: true, teluguItems: 1 });
  });

  it("reports wrong count, category and date", () => {
    const s = scoreCase([tx({ category: "groceries", date: "2026-12-11" })], [{ amount: 60, cats: ["milk"] }, { amount: 50, cats: ["transport"] }], today);
    expect(s.pass).toBe(false);
    expect(s.problems).toHaveLength(4);
  });
});
