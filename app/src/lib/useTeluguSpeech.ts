import { useCallback, useRef, useState } from "react";
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";

export type SpeechStatus = "idle" | "listening" | "done" | "no_speech" | "denied" | "unavailable" | "error";

/**
 * On-device Android speech recognition (the Google engine behind Gboard voice typing), Telugu.
 * Free, and audio never leaves the phone through our servers.
 */
export function useTeluguSpeech() {
  const [status, setStatus] = useState<SpeechStatus>("idle");
  const [transcript, setTranscript] = useState("");
  const finalText = useRef("");

  useSpeechRecognitionEvent("start", () => setStatus("listening"));

  useSpeechRecognitionEvent("result", (event) => {
    const text = event.results[0]?.transcript ?? "";
    setTranscript(text);
    if (event.isFinal) finalText.current = text;
  });

  useSpeechRecognitionEvent("error", (event) => {
    if (event.error === "aborted") return;
    if (event.error === "no-speech" || event.error === "speech-timeout") setStatus("no_speech");
    else if (event.error === "not-allowed") setStatus("denied");
    else if (event.error === "language-not-supported" || event.error === "service-not-allowed") setStatus("unavailable");
    else setStatus("error");
  });

  // "end" always comes last, including after errors.
  useSpeechRecognitionEvent("end", () => {
    setStatus((s) => (s === "listening" ? (finalText.current ? "done" : "no_speech") : s));
  });

  const start = useCallback(async () => {
    finalText.current = "";
    setTranscript("");
    if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
      setStatus("unavailable");
      return;
    }
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!perm.granted) {
      setStatus("denied");
      return;
    }
    setStatus("listening");
    ExpoSpeechRecognitionModule.start({
      lang: "te-IN",
      interimResults: true,
      continuous: false,
      // Older speakers pause mid-sentence; wait a little longer before deciding they're done.
      androidIntentOptions: { EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 2500 },
    });
  }, []);

  const stop = useCallback(() => ExpoSpeechRecognitionModule.stop(), []);
  const abort = useCallback(() => ExpoSpeechRecognitionModule.abort(), []);

  return { status, transcript, start, stop, abort };
}
