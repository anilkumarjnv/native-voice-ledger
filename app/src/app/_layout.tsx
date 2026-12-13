import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { migrate } from "@/db/schema";
import { colors } from "@/lib/theme";

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="ledger.db" onInit={migrate}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="record" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="entry/[id]" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
      </Stack>
    </SQLiteProvider>
  );
}
