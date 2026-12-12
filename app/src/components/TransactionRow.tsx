import { Pressable, StyleSheet, Text, View } from "react-native";
import { CATEGORIES, type Transaction } from "@nvl/shared";
import { CATEGORY_EMOJI, colors, type } from "@/lib/theme";
import { rupees } from "@/lib/format";
import { te } from "@/i18n/te";

interface Props {
  tx: Transaction;
  /** Shown on the confirm screen so a wrong entry can be dropped before saving. */
  onRemove?: () => void;
  /** e.g. "నిన్న": shown on the confirm screen when the entry is not for today. */
  dayLabel?: string;
}

export function TransactionRow({ tx, onRemove, dayLabel }: Props) {
  const income = tx.type === "income";
  const categoryLabel = income ? te.received : CATEGORIES[tx.category].te;
  // Skip the category line when it would just repeat the item ("పాలు / పాలు").
  const subtitle = [categoryLabel === tx.item ? null : categoryLabel, dayLabel].filter(Boolean).join(" · ");
  return (
    <View style={styles.row}>
      <Text style={styles.emoji}>{CATEGORY_EMOJI[tx.category]}</Text>
      <View style={styles.middle}>
        <Text style={styles.item} numberOfLines={1}>{tx.item}</Text>
        {subtitle ? <Text style={styles.category}>{subtitle}</Text> : null}
      </View>
      <Text style={[styles.amount, income && styles.income]}>
        {income ? "+" : ""}{rupees(tx.amount)}
      </Text>
      {onRemove && (
        <Pressable onPress={onRemove} hitSlop={12} accessibilityLabel={te.remove} style={styles.remove}>
          <Text style={styles.removeText}>✕</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
  },
  emoji: { fontSize: 30 },
  middle: { flex: 1 },
  item: { fontSize: type.body, color: colors.ink, fontWeight: "600" },
  category: { fontSize: type.small, color: colors.muted, marginTop: 2 },
  amount: { fontSize: type.body, color: colors.ink, fontWeight: "700" },
  income: { color: colors.income },
  remove: { marginLeft: 4, padding: 6 },
  removeText: { fontSize: 22, color: colors.danger },
});
