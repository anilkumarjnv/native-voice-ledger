import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { listMonths, type MonthSummary } from "@/db/transactions";
import { BackButton } from "@/components/BackButton";
import { rupees } from "@/lib/format";
import { colors, type } from "@/lib/theme";
import { te, teluguMonth } from "@/i18n/te";

/** Every month she has written something in, newest first. */
export default function Months() {
  const db = useSQLiteContext();
  const [months, setMonths] = useState<MonthSummary[]>([]);

  useFocusEffect(
    useCallback(() => {
      listMonths(db).then(setMonths);
    }, [db]),
  );

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <BackButton />
      <Text style={styles.title}>{te.pastMonths}</Text>
      <FlatList
        data={months}
        keyExtractor={(m) => m.month}
        contentContainerStyle={{ gap: 12, paddingVertical: 16 }}
        ListEmptyComponent={<Text style={styles.empty}>{te.noMonthsYet}</Text>}
        renderItem={({ item }) => <MonthCard m={item} />}
      />
    </SafeAreaView>
  );
}

function MonthCard({ m }: { m: MonthSummary }) {
  const left = m.received - m.spent;
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/months/[month]", params: { month: m.month } })}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]}
    >
      <View style={styles.cardTop}>
        <Text style={styles.monthName}>{teluguMonth(m.month)}</Text>
        <Text style={styles.chevron}>›</Text>
      </View>
      <View style={styles.row}>
        <Figure label={te.spent} value={rupees(m.spent)} />
        {m.received > 0 && <Figure label={te.received} value={rupees(m.received)} color={colors.income} />}
        {m.received > 0 && (
          <Figure
            label={left >= 0 ? te.left : te.overspentShort}
            value={rupees(Math.abs(left))}
            color={left >= 0 ? colors.ink : colors.danger}
          />
        )}
      </View>
    </Pressable>
  );
}

function Figure({ label, value, color = colors.ink }: { label: string; value: string; color?: string }) {
  return (
    <View>
      <Text style={styles.figureLabel}>{label}</Text>
      <Text style={[styles.figureValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16 },
  title: { fontSize: type.title, fontWeight: "700", color: colors.ink, marginTop: 8 },
  empty: { fontSize: type.body, color: colors.muted, textAlign: "center", marginTop: 32 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  monthName: { fontSize: type.body, fontWeight: "800", color: colors.ink },
  chevron: { fontSize: 32, color: colors.muted, lineHeight: 34 },
  row: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
  figureLabel: { fontSize: type.small, color: colors.muted },
  figureValue: { fontSize: type.body, fontWeight: "700", marginTop: 2 },
});
