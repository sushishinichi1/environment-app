import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useBarometerMeasurement } from "@/src/features/measurement/hooks/use-barometer-measurement";

function formatAvailability(isAvailable: boolean | null): string {
  if (isAvailable === null) {
    return "確認中";
  }

  return isAvailable ? "利用可能" : "利用不可";
}

function formatPressure(value: number | null): string {
  if (value === null) {
    return "-- hPa";
  }

  return `${value.toFixed(2)} hPa`;
}

function formatElapsedTime(elapsedMs: number): string {
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

function formatStatus(status: string): string {
  switch (status) {
    case "initializing":
      return "初期化中";
    case "running":
      return "測定中";
    case "stopping":
      return "停止処理中";
    case "unavailable":
      return "利用不可";
    default:
      return "停止中";
  }
}

export function MeasurementScreen() {
  const measurement = useBarometerMeasurement();
  const canStart =
    measurement.status === "idle" && measurement.isAvailable === true && measurement.sqliteReady;
  const canStop = measurement.status === "running";

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.appName}>環境観測</Text>
          <Text style={styles.subtitle}>スマートフォン内蔵の気圧計で約1秒ごとに記録します。</Text>
        </View>

        <View style={styles.panel}>
          <InfoRow label="気圧計の利用可否" value={formatAvailability(measurement.isAvailable)} />
          <InfoRow label="現在の気圧" value={formatPressure(measurement.latestPressure)} />
          <InfoRow label="測定状態" value={formatStatus(measurement.status)} />
          <InfoRow label="測定経過時間" value={formatElapsedTime(measurement.elapsedMs)} />
          <InfoRow label="今回取得したデータ件数" value={`${measurement.readingCount} 件`} />
        </View>

        <View style={styles.buttonRow}>
          <Pressable
            accessibilityRole="button"
            disabled={!canStart}
            onPress={() => void measurement.start()}
            style={[styles.button, styles.startButton, !canStart && styles.disabledButton]}>
            <Text style={styles.buttonText}>測定開始</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={!canStop}
            onPress={() => void measurement.stop()}
            style={[styles.button, styles.stopButton, !canStop && styles.disabledButton]}>
            <Text style={styles.buttonText}>測定停止</Text>
          </Pressable>
        </View>

        <View style={styles.panel}>
          <InfoRow
            label="最後に保存したセッションのID"
            value={measurement.latestSession ? `${measurement.latestSession.sessionId}` : "なし"}
          />
          <InfoRow
            label="最後に保存したセッションの気圧データ件数"
            value={measurement.latestSession ? `${measurement.latestSession.readingCount} 件` : "なし"}
          />
        </View>

        <View style={styles.messageBox}>
          <Text style={styles.messageTitle}>エラー内容</Text>
          <Text style={styles.messageText}>{measurement.errorMessage ?? "エラーはありません。"}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.infoValue}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f6f8f5",
  },
  container: {
    flexGrow: 1,
    gap: 18,
    padding: 20,
  },
  header: {
    gap: 8,
    paddingTop: 12,
  },
  appName: {
    color: "#17221c",
    fontSize: 34,
    fontWeight: "700",
  },
  subtitle: {
    color: "#56665d",
    fontSize: 15,
    lineHeight: 22,
  },
  panel: {
    borderColor: "#d8e1db",
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: "#ffffff",
  },
  infoRow: {
    borderBottomColor: "#e8eee9",
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 6,
    minHeight: 76,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  infoLabel: {
    color: "#5e6e64",
    fontSize: 13,
  },
  infoValue: {
    color: "#17221c",
    fontSize: 22,
    fontWeight: "700",
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
  },
  button: {
    alignItems: "center",
    borderRadius: 8,
    flex: 1,
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: 12,
  },
  startButton: {
    backgroundColor: "#246b53",
  },
  stopButton: {
    backgroundColor: "#93443c",
  },
  disabledButton: {
    backgroundColor: "#aab6af",
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  messageBox: {
    borderColor: "#d8e1db",
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: "#ffffff",
    gap: 8,
    padding: 16,
  },
  messageTitle: {
    color: "#5e6e64",
    fontSize: 13,
    fontWeight: "700",
  },
  messageText: {
    color: "#17221c",
    fontSize: 15,
    lineHeight: 22,
  },
});
