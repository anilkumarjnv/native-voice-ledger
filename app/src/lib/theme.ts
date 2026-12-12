import type { CategoryKey } from "@nvl/shared";

/** Warm, high-contrast palette with large type: the main user is an older adult. */
export const colors = {
  bg: "#FFF8EF",
  card: "#FFFFFF",
  ink: "#2B2118",
  muted: "#6E6256",
  line: "#EADFD2",
  brand: "#C2410C",
  brandSoft: "#FDE6D3",
  income: "#15803D",
  danger: "#B91C1C",
} as const;

export const type = {
  hero: 34,
  title: 24,
  body: 20,
  small: 16,
} as const;

export const CATEGORY_EMOJI: Record<CategoryKey, string> = {
  groceries: "🛒",
  vegetables_fruits: "🥬",
  milk: "🥛",
  house_help: "🧹",
  bills: "💡",
  rent: "🏠",
  transport: "🛺",
  medical: "💊",
  education: "📚",
  pooja_festival: "🪔",
  functions_gifts: "🎁",
  clothes: "👗",
  eating_out: "🍽️",
  income: "💰",
  other: "📌",
};
