import { useCallback, useState } from "react";
import { Pressable, SectionList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  incomeBySource,
  listSince,
  monthTotals,
  type MonthTotals,
  type SourceTotal,
  type StoredTransaction,
} from "@/db/transactions";
import { TransactionRow } from "@/components/TransactionRow";
import { localDate, localYesterday, rupees } from "@/lib/format";
import { colors, type } from "@/lib/theme";
import { te, teluguDay } from "@/i18n/te";

/** Expenses tab shows the last week; income tab shows the whole month (it arrives a few times a month). */
const EXPENSE_DAYS = 7;

type Tab = "expense" | "income";
type Section = { title: string; data: StoredTransaction[] };

function groupByDay(rows: StoredTransaction[], today: string, yesterday: string): Section[] {
  const byDay = new Map<string, StoredTransaction[]>();
  for (const r of rows) byDay.set(r.date, [...(byDay.get(r.date) ?? []), r]);
  return [...byDay].map(([date, data]) => ({ title: teluguDay(date, today, yesterday), data }));
}

export default function Home() {
  const db = useSQLiteContext();
  const [tab, setTab] = useState<Tab>("expense");
  const [totals, setTotals] = useState<MonthTotals>({ spent: 0, received: 0 });
  const [expenses, setExpenses] = useState<Section[]>([]);
  const [income, setIncome] = useState<Section[]>([]);
  const [sources, setSources] = useState<SourceTotal[]>([]);
  const today = localDate();
  const month = today.slice(0, 7);
  const left = totals.received - totals.spent;

  // Reload whenever the screen comes back into view (e.g. after saving on the record screen).
  useFocusEffect(
    useCallback(() => {
      const since = new Date();
      since.setDate(since.getDate() - (EXPENSE_DAYS - 1));
      const yesterday = localYesterday();
      Promise.all([
        monthTotals(db, month),
        listSince(db, localDate(since), "expense"),
        listSince(db, `${month}-01`, "income"),
        incomeBySource(db, month),
      ]).then(([t, exp, inc, src]) => {
        setTotals(t);
        setExpenses(groupByDay(exp, today, yesterday));
        setIncome(groupByDay(inc, today, yesterday));
        setSources(src);
      });
    }, [db, today, month]),
  );

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{te.appTitle}</Text>
        <Pressable
          onPress={() => router.push("/months")}
          accessibilityRole="button"
          hitSlop={8}
          style={styles.monthsLink}
        >
          <Text style={styles.monthsLinkText}>{te.pastMonths} ›</Text>
        </Pressable>
      </View>

      <View style={styles.summary}>
        {totals.received > 0 ? (
          <>
            <Text style={styles.summaryLabel}>{left >= 0 ? te.leftThisMonth : te.overspent}</Text>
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
            <Text style={styles.summaryLabel}>{te.thisMonthSpent}</Text>
            <Text style={styles.summaryAmount}>{rupees(totals.spent)}</Text>
            <Text style={styles.hintOnBrand}>{te.incomeHint}</Text>
          </>
        )}
      </View>

      <View style={styles.tabs} accessibilityRole="tablist">
        {(["expense", "income"] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t }}
            style={[styles.tab, tab === t && styles.tabActive]}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === "expense" ? te.tabExpenses : te.tabIncome}
            </Text>
          </Pressable>
        ))}
      </View>

      <SectionList
        style={styles.list}
        contentContainerStyle={{ paddingBottom: 140, gap: 10 }}
        sections={tab === "expense" ? expenses : income}
        keyExtractor={(t) => t.id}
        renderSectionHeader={({ section }) => <Text style={styles.day}>{section.title}</Text>}
        renderItem={({ item }) => <TransactionRow tx={item} onPress={() => router.push(`/entry/${item.id}`)} />}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          tab === "income" && sources.length > 0 ? (
            <View style={styles.sources}>
              <Text style={styles.day}>{te.fromWhom}</Text>
              {sources.map((s) => (
                <View key={s.item} style={styles.sourceRow}>
                  <Text style={styles.sourceName} numberOfLines={1}>{s.item}</Text>
                  <Text style={styles.sourceAmount}>{rupees(s.total)}</Text>
                </View>
              ))}
            </View>
          ) : undefined
        }
        ListFooterComponent={
          (tab === "expense" ? expenses : income).length > 0 ? <Text style={styles.fixHint}>{te.tapToFix}</Text> : undefined
        }
        ListEmptyComponent={
          <Text style={styles.empty}>{tab === "expense" ? te.noExpensesYet : te.noIncomeYet}</Text>
        }
      />

      <Pressable
        onPress={() => router.push("/record")}
        accessibilityRole="button"
        accessibilityLabel={te.tapToSpeak}
        style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.95 }] }]}
      >
        <Text style={styles.fabIcon}>🎤</Text>
        <Text style={styles.fabLabel}>{te.speak}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16 },
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
  title: { fontSize: type.title, fontWeight: "700", color: colors.ink },
  monthsLink: { backgroundColor: colors.brandSoft, borderRadius: 12, paddingHorizontal: 12, minHeight: 44, justifyContent: "center" },
  monthsLinkText: { fontSize: type.small, color: colors.brand, fontWeight: "800" },
  summary: { backgroundColor: colors.brand, borderRadius: 20, padding: 20, marginTop: 16 },
  summaryLabel: { color: "#FFE9D6", fontSize: type.body },
  summaryAmount: { color: "#fff", fontSize: type.hero, fontWeight: "800", marginTop: 4 },
  hintOnBrand: { color: "#FFE9D6", fontSize: type.small, marginTop: 8 },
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
  tabs: {
    flexDirection: "row",
    backgroundColor: colors.brandSoft,
    borderRadius: 14,
    padding: 4,
    marginTop: 16,
  },
  tab: { flex: 1, minHeight: 48, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  tabActive: { backgroundColor: colors.card, elevation: 2 },
  tabText: { fontSize: type.body, color: colors.muted, fontWeight: "600" },
  tabTextActive: { color: colors.brand, fontWeight: "800" },
  list: { flex: 1, marginTop: 8 },
  day: { fontSize: type.small, color: colors.muted, fontWeight: "700", marginTop: 8 },
  sources: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
    paddingBottom: 8,
    marginTop: 4,
  },
  sourceRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, gap: 12 },
  sourceName: { flex: 1, fontSize: type.body, color: colors.ink, fontWeight: "600" },
  sourceAmount: { fontSize: type.body, color: colors.income, fontWeight: "700" },
  empty: { fontSize: type.body, color: colors.muted, textAlign: "center", marginTop: 32 },
  fixHint: { fontSize: type.small, color: colors.muted, textAlign: "center", marginTop: 12 },
  // Bottom-right, within thumb reach for a right-handed grip; list scrolls underneath.
  fab: {
    position: "absolute",
    right: 20,
    bottom: 28,
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
    elevation: 8,
  },
  fabIcon: { fontSize: 38 },
  fabLabel: { fontSize: 14, color: "#fff", fontWeight: "800", marginTop: -2 },
});
