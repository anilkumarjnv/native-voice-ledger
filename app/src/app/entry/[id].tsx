import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { CATEGORIES, CATEGORY_KEYS, type CategoryKey } from "@nvl/shared";
import { deleteTransaction, getTransaction, updateTransaction, type StoredTransaction } from "@/db/transactions";
import { BackButton } from "@/components/BackButton";
import { BigButton } from "@/components/BigButton";
import { localDate, localYesterday } from "@/lib/format";
import { CATEGORY_EMOJI, colors, type } from "@/lib/theme";
import { te, teluguDay } from "@/i18n/te";

/** Days offered for moving an entry: the last week, plus the entry's own day if older. */
function dayChoices(current: string): string[] {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return localDate(d);
  });
  return days.includes(current) ? days : [...days, current];
}

/** Fix or remove a saved entry, for when something was heard or said wrongly. */
export default function EditEntry() {
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const [entry, setEntry] = useState<StoredTransaction | null | undefined>(undefined);
  const [amount, setAmount] = useState("");
  const [item, setItem] = useState("");
  const [category, setCategory] = useState<CategoryKey>("other");
  const [date, setDate] = useState("");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getTransaction(db, id).then((t) => {
      setEntry(t);
      if (!t) return;
      setAmount(String(t.amount));
      setItem(t.item);
      setCategory(t.category);
      setDate(t.date);
    });
  }, [db, id]);

  if (entry === undefined) return <SafeAreaView style={styles.screen} />;
  if (entry === null) {
    return (
      <SafeAreaView style={styles.screen}>
        <BackButton />
        <Text style={styles.gone}>{te.entryGone}</Text>
      </SafeAreaView>
    );
  }

  async function save() {
    const value = Number(amount.replace(/[,₹\s]/g, ""));
    if (!Number.isFinite(value) || value <= 0) {
      setError(te.badAmount);
      return;
    }
    setBusy(true);
    try {
      await updateTransaction(db, id, {
        type: category === "income" ? "income" : "expense",
        amount: value,
        category,
        item: item.trim() || CATEGORIES[category].te,
        date,
      });
      router.back();
    } catch {
      setBusy(false);
      setError(te.failed);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await deleteTransaction(db, id);
      router.back();
    } catch {
      setBusy(false);
      setError(te.failed);
    }
  }

  const today = localDate();
  const yesterday = localYesterday();

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <BackButton />
        <Text style={styles.title}>{te.editEntry}</Text>
        {entry.transcript ? <Text style={styles.transcript}>“{entry.transcript}”</Text> : null}

        <Text style={styles.label}>{te.amount}</Text>
        <TextInput
          style={styles.input}
          value={amount}
          onChangeText={(v) => {
            setAmount(v);
            setError("");
          }}
          keyboardType="numeric"
          selectTextOnFocus
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.label}>{te.itemName}</Text>
        <TextInput style={styles.input} value={item} onChangeText={setItem} />

        <Text style={styles.label}>{te.category}</Text>
        <View style={styles.chips}>
          {CATEGORY_KEYS.map((k) => (
            <Chip key={k} selected={category === k} onPress={() => setCategory(k)}>
              {CATEGORY_EMOJI[k]} {CATEGORIES[k].te}
            </Chip>
          ))}
        </View>

        <Text style={styles.label}>{te.day}</Text>
        <View style={styles.chips}>
          {dayChoices(entry.date).map((d) => (
            <Chip key={d} selected={date === d} onPress={() => setDate(d)}>
              {teluguDay(d, today, yesterday)}
            </Chip>
          ))}
        </View>
      </ScrollView>

      <View style={styles.actions}>
        {confirmDelete ? (
          <>
            <Text style={styles.confirm}>{te.deleteConfirm}</Text>
            <Pressable
              onPress={remove}
              disabled={busy}
              accessibilityRole="button"
              style={({ pressed }) => [styles.danger, (pressed || busy) && { opacity: 0.6 }]}
            >
              <Text style={styles.dangerText}>{te.yesDelete}</Text>
            </Pressable>
            <BigButton label={te.cancel} variant="secondary" onPress={() => setConfirmDelete(false)} />
          </>
        ) : (
          <>
            <BigButton label={te.save} onPress={save} disabled={busy} />
            <Pressable
              onPress={() => setConfirmDelete(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.deleteLink, pressed && { opacity: 0.6 }]}
            >
              <Text style={styles.deleteLinkText}>🗑 {te.deleteEntry}</Text>
            </Pressable>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

function Chip({ selected, onPress, children }: { selected: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{children}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: 16, paddingBottom: 24 },
  title: { fontSize: type.title, fontWeight: "700", color: colors.ink, marginTop: 4 },
  transcript: { fontSize: type.small, color: colors.muted, marginTop: 6 },
  gone: { fontSize: type.body, color: colors.muted, textAlign: "center", marginTop: 48 },
  label: { fontSize: type.small, color: colors.muted, fontWeight: "700", marginTop: 20, marginBottom: 8 },
  input: {
    minHeight: 56,
    fontSize: type.title,
    color: colors.ink,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
  },
  error: { fontSize: type.small, color: colors.danger, marginTop: 6, fontWeight: "700" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    justifyContent: "center",
  },
  chipSelected: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontSize: type.small, color: colors.ink, fontWeight: "600" },
  chipTextSelected: { color: "#fff" },
  actions: { padding: 16, gap: 10, borderTopWidth: 1, borderTopColor: colors.line },
  confirm: { fontSize: type.body, color: colors.ink, fontWeight: "700", textAlign: "center" },
  danger: { minHeight: 60, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.danger },
  dangerText: { fontSize: type.body, fontWeight: "700", color: "#fff" },
  deleteLink: { minHeight: 52, alignItems: "center", justifyContent: "center" },
  deleteLinkText: { fontSize: type.body, color: colors.danger, fontWeight: "700" },
});
