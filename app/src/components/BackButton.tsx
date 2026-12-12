import { Pressable, StyleSheet, Text } from "react-native";
import { router } from "expo-router";
import { colors, type } from "@/lib/theme";
import { te } from "@/i18n/te";

/** Big, labelled back button: easier for her than the system back gesture. */
export function BackButton() {
  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
      accessibilityRole="button"
      accessibilityLabel={te.back}
      hitSlop={12}
      style={styles.button}
    >
      <Text style={styles.text}>‹ {te.back}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignSelf: "flex-start", minHeight: 48, justifyContent: "center", marginTop: 4 },
  text: { fontSize: type.body, color: colors.brand, fontWeight: "700" },
});
