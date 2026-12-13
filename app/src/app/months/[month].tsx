import { useCallback, useState } from "react";
import { SectionList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { CATEGORIES } from "@nvl/shared";
import {
  categoryTotals,
  incomeBySource,
  listMonth,
  monthTotals,
  type CategoryTotal,
  type MonthTotals,
  type SourceTotal,
  type StoredTransaction,
} from "@/db/transactions";
import { BackButton } from "@/components/BackButton";
import { TransactionRow } from "@/components/TransactionRow";
import { localDate, localYesterday, rupees } from "@/lib/format";
import { CATEGORY_EMOJI, colors, type } from "@/lib/theme";
import { previousMonth, te, teluguDay, teluguMonth } from "@/i18n/te";

interface Data {
  totals: MonthTotals;
  lastMonthSpent: number;
  /** Set for the current month: the comparison only covers days 1..this. */
  soFarDay: number | null;
  categories: CategoryTotal[];
  sources: SourceTotal[];
  sections: { title: string; data: StoredTransaction[] }[];
}

/** One month: totals, comparison with the month before, where the money went, who gave money, every entry. */
export default function MonthDetail() {
  const { month = "" } = useLocalSearchParams<{ month: string }>();
  const db = useSQLiteContext();
  const [data, setData] = useState<Data | null>(null);

  useFocusEffect(
    useCallback(() => {
      const today = localDate();
      const yesterday = localYesterday();
      const soFarDay = month === today.slice(0, 7) ? Number(today.slice(8, 10)) : null;
      Promise.all([
        monthTotals(db, month),
        monthTotals(db, previousMonth(month), soFarDay ?? 31),
        categoryTotals(db, month),
        incomeBySource(db, month),
        listMonth(db, month),
      ]).then(([totals, last, categories, sources, rows]) => {
        const byDay = new Map<string, StoredTransaction[]>();
        for (const r of rows) byDay.set(r.date, [...(byDay.get(r.date) ?? []), r]);
        setData({
          totals,
          lastMonthSpent: last.spent,
          soFarDay,
          categories,
          sources,
          sections: [...byDay].map(([date, d]) => ({ title: teluguDay(date, today, yesterday), data: d })),
        });
      });
    }, [db, month]),
  );

  if (!data) return <SafeAreaView style={styles.screen} />;
  const { totals, lastMonthSpent, soFarDay, categories, sources, sections } = data;
  const left = totals.received - totals.spent;
  const biggest = categories[0]?.total ?? 1;

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <SectionList
        sections={sections}
        keyExtractor={(t) => t.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 32, gap: 10 }}
        renderSectionHeader={({ section }) => <Text style={styles.heading}>{section.title}</Text>}
        renderItem={({ item }) => <TransactionRow tx={item} onPress={() => router.push(`/entry/${item.id}`)} />}
        ListHeaderComponent={
          <View>
            <BackButton />
            <Text style={styles.title}>{teluguMonth(month)}</Text>

            <View style={styles.summary}>
              {totals.received > 0 ? (
                <>
                  <Text style={styles.summaryLabel}>{left >= 0 ? te.left : te.overspent}</Text>
                  <Text style={styles.summaryAmount}>{rupees(Math.abs(left))}</Text>
                  <View style={styles.split}>
                    <View>
                      <Text style={styles.splitLabel}>{te.received}</Text>
                      <Text style={styles.splitValue}>{rupees(totals.received)}</Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={styles.splitLabel}>{te.spent}</Text>
                      <Text style={styles.splitValue}>{rupees(totals.spent)}</Text>
                    </View>
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.summaryLabel}>{te.spent}</Text>
                  <Text style={styles.summaryAmount}>{rupees(totals.spent)}</Text>
                </>
              )}
              {lastMonthSpent > 0 && (
                <Text style={styles.compare}>
                  {comparison(totals.spent, lastMonthSpent)}
                  {soFarDay ? `\n${te.soFarVsLastMonth(soFarDay)}` : ""}
                </Text>
              )}
            </View>

            {categories.length > 0 && (
              <View style={styles.box}>
                <Text style={styles.heading}>{te.whereItWent}</Text>
                {categories.map((c) => (
                  <View key={c.category} style={styles.catRow}>
                    <Text style={styles.catEmoji}>{CATEGORY_EMOJI[c.category]}</Text>
                    <View style={{ flex: 1 }}>
                      <View style={styles.catLine}>
                        <Text style={styles.catName} numberOfLines={1}>{CATEGORIES[c.category].te}</Text>
                        <Text style={styles.catAmount}>{rupees(c.total)}</Text>
                      </View>
                      <View style={styles.barTrack}>
                        <View style={[styles.bar, { width: `${Math.max(4, (c.total / biggest) * 100)}%` }]} />
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {sources.length > 0 && (
              <View style={styles.box}>
                <Text style={styles.heading}>{te.fromWhom}</Text>
                {sources.map((s) => (
                  <View key={s.item} style={styles.catLine}>
                    <Text style={styles.catName} numberOfLines={1}>{s.item}</Text>
                    <Text style={[styles.catAmount, { color: colors.income }]}>{rupees(s.total)}</Text>
                  </View>
                ))}
              </View>
            )}

            {sections.length > 0 && <Text style={[styles.heading, { marginTop: 20 }]}>{te.allEntries}</Text>}
          </View>
        }
      />
    </SafeAreaView>
  );
}

function comparison(spent: number, lastSpent: number): string {
  const diff = spent - lastSpent;
  if (Math.abs(diff) < 1) return te.vsLastMonthSame;
  return diff > 0 ? te.vsLastMonthMore(rupees(diff)) : te.vsLastMonthLess(rupees(-diff));
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16 },
  title: { fontSize: type.title, fontWeight: "700", color: colors.ink, marginTop: 4 },
  heading: { fontSize: type.small, color: colors.muted, fontWeight: "700", marginTop: 8 },
  summary: { backgroundColor: colors.brand, borderRadius: 20, padding: 20, marginTop: 16 },
  summaryLabel: { color: "#FFE9D6", fontSize: type.body },
  summaryAmount: { color: "#fff", fontSize: type.hero, fontWeight: "800", marginTop: 4 },
  split: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.3)",
  },
  splitLabel: { color: "#FFE9D6", fontSize: type.small },
  splitValue: { color: "#fff", fontSize: type.body, fontWeight: "700", marginTop: 2 },
  compare: { color: "#fff", fontSize: type.small, marginTop: 12, fontWeight: "600" },
  box: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
    paddingBottom: 12,
    marginTop: 16,
    gap: 10,
  },
  catRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  catEmoji: { fontSize: 26 },
  catLine: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  catName: { flex: 1, fontSize: type.body, color: colors.ink, fontWeight: "600" },
  catAmount: { fontSize: type.body, color: colors.ink, fontWeight: "700" },
  barTrack: { height: 8, backgroundColor: colors.brandSoft, borderRadius: 4, marginTop: 6 },
  bar: { height: 8, backgroundColor: colors.brand, borderRadius: 4 },
});
