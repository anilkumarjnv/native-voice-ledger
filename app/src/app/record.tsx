import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import type { Transaction } from "@nvl/shared";
import { BigButton } from "@/components/BigButton";
import { TransactionRow } from "@/components/TransactionRow";
import { insertTransactions } from "@/db/transactions";
import { parseSpeech, ParseError } from "@/lib/api";
import { useTeluguSpeech } from "@/lib/useTeluguSpeech";
import { localDate, localYesterday } from "@/lib/format";
import { colors, type } from "@/lib/theme";
import { te, teluguDay } from "@/i18n/te";

type Phase =
  | { kind: "listening" }
  | { kind: "typing" }
  | { kind: "parsing" }
  | { kind: "review"; txs: Transaction[] }
  | { kind: "message"; text: string; canSpeak: boolean };

export default function Record() {
  const db = useSQLiteContext();
  const speech = useTeluguSpeech();
  const [phase, setPhase] = useState<Phase>({ kind: "listening" });
  const [heard, setHeard] = useState("");
  const [typed, setTyped] = useState("");
  const [saving, setSaving] = useState(false);

  // Start listening as soon as the screen opens: one tap from home to speaking.
  useEffect(() => {
    speech.start();
    return () => speech.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // React to what the recognizer reports.
  useEffect(() => {
    if (phase.kind !== "listening") return;
    switch (speech.status) {
      case "done":
        understand(speech.transcript);
        break;
      case "no_speech":
        setPhase({ kind: "message", text: te.noSpeech, canSpeak: true });
        break;
      case "denied":
        setPhase({ kind: "message", text: te.micPermission, canSpeak: false });
        break;
      case "unavailable":
        setPhase({ kind: "message", text: te.speechUnavailable, canSpeak: false });
        break;
      case "error":
        setPhase({ kind: "message", text: te.failed, canSpeak: true });
        break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speech.status]);

  async function understand(text: string) {
    setHeard(text);
    setPhase({ kind: "parsing" });
    try {
      const txs = await parseSpeech(text);
      setPhase(txs.length ? { kind: "review", txs } : { kind: "message", text: te.noAmount, canSpeak: true });
    } catch (err) {
      const kind = err instanceof ParseError ? err.kind : "failed";
      const msg = kind === "network" ? te.network : kind === "daily_limit" ? te.dailyLimit : te.failed;
      setPhase({ kind: "message", text: msg, canSpeak: kind !== "daily_limit" });
    }
  }

  function speakAgain() {
    setHeard("");
    setPhase({ kind: "listening" });
    speech.start();
  }

  function typeInstead() {
    speech.abort();
    setPhase({ kind: "typing" });
  }

  async function save(txs: Transaction[]) {
    setSaving(true);
    try {
      await insertTransactions(db, txs, heard);
      router.back();
    } catch {
      setSaving(false);
      setPhase({ kind: "message", text: te.failed, canSpeak: true });
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {phase.kind === "listening" && (
          <View style={styles.center}>
            <View style={styles.pulse}>
              <Text style={styles.micIcon}>🎤</Text>
            </View>
            <Text style={styles.status}>{te.listening}</Text>
            <Text style={styles.live}>{speech.transcript || te.exampleHint}</Text>
          </View>
        )}

        {phase.kind === "typing" && (
          <View style={{ gap: 16 }}>
            <TextInput
              style={styles.input}
              value={typed}
              onChangeText={setTyped}
              placeholder={te.typePlaceholder}
              placeholderTextColor={colors.muted}
              autoFocus
              multiline
            />
            <BigButton label={te.ok} onPress={() => typed.trim() && understand(typed.trim())} />
          </View>
        )}

        {phase.kind === "parsing" && (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.brand} />
            <Text style={styles.status}>{te.understanding}</Text>
            <Text style={styles.live}>{heard}</Text>
          </View>
        )}

        {phase.kind === "review" && (
          <View style={{ gap: 12 }}>
            <Text style={styles.label}>{te.youSaid}</Text>
            <Text style={styles.heard}>“{heard}”</Text>
            <Text style={[styles.label, { marginTop: 8 }]}>{te.checkAndSave}</Text>
            {phase.txs.map((t, i) => (
              <TransactionRow
                key={`${i}-${t.amount}`}
                tx={t}
                dayLabel={t.date === localDate() ? undefined : teluguDay(t.date, localDate(), localYesterday())}
                onRemove={() => {
                  const rest = phase.txs.filter((_, j) => j !== i);
                  if (rest.length) setPhase({ kind: "review", txs: rest });
                  else speakAgain();
                }}
              />
            ))}
          </View>
        )}

        {phase.kind === "message" && (
          <View style={styles.center}>
            <Text style={styles.message}>{phase.text}</Text>
            {heard ? <Text style={styles.live}>“{heard}”</Text> : null}
          </View>
        )}
      </ScrollView>

      <View style={styles.actions}>
        {phase.kind === "review" && (
          <BigButton label={te.save} onPress={() => save(phase.txs)} disabled={saving} />
        )}
        {phase.kind === "listening" && <BigButton label={te.ok} onPress={speech.stop} />}
        {(phase.kind === "review" || (phase.kind === "message" && phase.canSpeak)) && (
          <BigButton label={te.speakAgain} variant="secondary" onPress={speakAgain} />
        )}
        {phase.kind !== "typing" && phase.kind !== "parsing" && (
          <BigButton label={te.typeInstead} variant="secondary" onPress={typeInstead} />
        )}
        <BigButton label={te.cancel} variant="secondary" onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: 16, flexGrow: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, paddingVertical: 32 },
  pulse: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  micIcon: { fontSize: 52 },
  status: { fontSize: type.title, fontWeight: "700", color: colors.ink },
  live: { fontSize: type.body, color: colors.muted, textAlign: "center" },
  label: { fontSize: type.small, color: colors.muted, fontWeight: "700" },
  heard: { fontSize: type.body, color: colors.ink },
  message: { fontSize: type.title, color: colors.ink, textAlign: "center", lineHeight: 34 },
  input: {
    minHeight: 120,
    fontSize: type.title,
    color: colors.ink,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    textAlignVertical: "top",
  },
  actions: { padding: 16, gap: 10 },
});
