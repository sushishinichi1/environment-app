import { StyleSheet, Text, View } from "react-native";

import type { MicrophonePermissionStatus, RecordingStatus } from "@/src/types/recording";

interface AudioStatusPanelProps {
  status: RecordingStatus;
  elapsedMs: number;
  microphonePermissionStatus: MicrophonePermissionStatus;
  errorMessage: string | null;
}

function formatElapsedTime(elapsedMs: number): string {
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

function formatRecordingStatus(status: RecordingStatus): string {
  switch (status) {
    case "checking-permission":
      return "\u6a29\u9650\u78ba\u8a8d\u4e2d";
    case "preparing":
      return "\u9332\u97f3\u6e96\u5099\u4e2d";
    case "recording":
      return "\u9332\u97f3\u4e2d";
    case "stopping":
      return "\u505c\u6b62\u4e2d";
    case "saved":
      return "\u4fdd\u5b58\u6e08\u307f";
    case "permission-denied":
      return "\u30de\u30a4\u30af\u6a29\u9650\u306a\u3057";
    case "failed":
      return "\u9332\u97f3\u30a8\u30e9\u30fc";
    default:
      return "\u5f85\u6a5f\u4e2d";
  }
}

function formatPermissionStatus(status: MicrophonePermissionStatus): string {
  switch (status) {
    case "granted":
      return "\u8a31\u53ef\u6e08\u307f";
    case "denied":
      return "\u62d2\u5426";
    default:
      return "\u672a\u78ba\u8a8d";
  }
}

export function AudioStatusPanel({
  status,
  elapsedMs,
  microphonePermissionStatus,
  errorMessage,
}: AudioStatusPanelProps) {
  const isRecording = status === "recording";

  return (
    <View style={styles.panel}>
      <View style={styles.headerRow}>
        <View style={[styles.recordingDot, isRecording && styles.recordingDotActive]} />
        <Text style={styles.title}>
          {isRecording ? "\u74b0\u5883\u97f3\u3092\u9332\u97f3\u4e2d" : "\u74b0\u5883\u97f3\u9332\u97f3"}
        </Text>
      </View>
      <StatusRow label={"\u9332\u97f3\u7d4c\u904e\u6642\u9593"} value={formatElapsedTime(elapsedMs)} />
      <StatusRow label={"\u30de\u30a4\u30af\u6a29\u9650"} value={formatPermissionStatus(microphonePermissionStatus)} />
      <StatusRow label={"\u9332\u97f3\u72b6\u614b"} value={formatRecordingStatus(status)} />
      {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
    </View>
  );
}

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statusRow}>
      <Text style={styles.statusLabel}>{label}</Text>
      <Text style={styles.statusValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: "#ffffff",
    borderColor: "#d8e1db",
    borderRadius: 8,
    borderWidth: 1,
    gap: 10,
    padding: 16,
  },
  headerRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },
  recordingDot: {
    backgroundColor: "#b9c4bd",
    borderRadius: 6,
    height: 12,
    width: 12,
  },
  recordingDotActive: {
    backgroundColor: "#d23a2f",
  },
  title: {
    color: "#17221c",
    fontSize: 18,
    fontWeight: "700",
  },
  statusRow: {
    gap: 4,
  },
  statusLabel: {
    color: "#5e6e64",
    fontSize: 13,
  },
  statusValue: {
    color: "#17221c",
    fontSize: 16,
    fontWeight: "700",
  },
  errorText: {
    color: "#93443c",
    fontSize: 14,
    lineHeight: 20,
  },
});
