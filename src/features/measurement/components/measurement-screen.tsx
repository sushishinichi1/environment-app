import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AfterRatingForm } from "@/src/features/measurement/components/after-rating-form";
import { AudioStatusPanel } from "@/src/features/measurement/components/audio-status-panel";
import { BeforeRatingForm } from "@/src/features/measurement/components/before-rating-form";
import { RecordingPlayer } from "@/src/features/measurement/components/recording-player";
import { SessionSharePanel } from "@/src/features/measurement/components/session-share-panel";
import {
  type MeasurementLocationStatus,
  useBarometerMeasurement,
} from "@/src/features/measurement/hooks/use-barometer-measurement";
import {
  type AfterRatingInput,
  type BeforeRatingInput,
  type PlaceType,
  isRatingValue,
} from "@/src/types/subjective-rating";

const INITIAL_BEFORE_RATING: BeforeRatingInput = {
  placeName: "",
  placeType: "park",
  comfort: 5,
  fatigue: 5,
  heat: 5,
  noise: 5,
  note: "",
};

const INITIAL_AFTER_RATING: AfterRatingInput = {
  comfort: 5,
  calm: 5,
  noise: 5,
  nature: 5,
  revisit: 5,
  note: "",
};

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

function formatCoordinate(value: number | null | undefined): string {
  if (typeof value !== "number") {
    return "--";
  }

  return value.toFixed(6);
}

function formatAccuracy(value: number | null | undefined): string {
  if (typeof value !== "number") {
    return "-- m";
  }

  return `${value.toFixed(1)} m`;
}

function formatElapsedTime(elapsedMs: number): string {
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

function formatLocationStatus(status: MeasurementLocationStatus, hasSavedLocation: boolean): string {
  switch (status) {
    case "loading":
      return "取得中";
    case "success":
      return "取得済み";
    case "permission-denied":
      return "権限なし";
    case "failed":
      return "取得失敗";
    default:
      return hasSavedLocation ? "取得済み" : "未取得";
  }
}

function formatPlaceType(placeType: PlaceType | null | undefined): string {
  switch (placeType) {
    case "river":
      return "川辺";
    case "park":
      return "公園";
    case "city":
      return "都市";
    case "indoor":
      return "屋内";
    case "other":
      return "その他";
    default:
      return "--";
  }
}

function isValidBeforeRating(input: BeforeRatingInput): boolean {
  return [input.comfort, input.fatigue, input.heat, input.noise].every(isRatingValue);
}

function isValidAfterRating(input: AfterRatingInput): boolean {
  return [input.comfort, input.calm, input.noise, input.nature, input.revisit].every(
    isRatingValue
  );
}

export function MeasurementScreen() {
  const measurement = useBarometerMeasurement();
  const [beforeRating, setBeforeRating] = useState<BeforeRatingInput>(INITIAL_BEFORE_RATING);
  const [afterRating, setAfterRating] = useState<AfterRatingInput>(INITIAL_AFTER_RATING);
  const [formError, setFormError] = useState<string | null>(null);
  const displayedLocation =
    measurement.currentSessionLocation ?? measurement.latestSession?.location ?? null;
  const hasDisplayedLocation = displayedLocation !== null;
  const canStart =
    (measurement.workflowStatus === "before" || measurement.workflowStatus === "saved") &&
    measurement.status === "idle" &&
    measurement.isAvailable === true &&
    measurement.sqliteReady;
  const canStop = measurement.workflowStatus === "running" && measurement.status === "running";
  const latestBeforeComfort = measurement.latestSession?.ratings.before?.comfort;
  const latestAfterComfort = measurement.latestSession?.ratings.after?.comfort;
  const hasError = Boolean(
    measurement.errorMessage || measurement.locationErrorMessage || measurement.audioErrorMessage
  );

  const handleStart = async (): Promise<void> => {
    if (!beforeRating.placeName.trim()) {
      setFormError("場所の名前は必須です。");
      return;
    }

    if (!isValidBeforeRating(beforeRating)) {
      setFormError("数値評価は1〜10の整数で入力してください。");
      return;
    }

    setFormError(null);
    await measurement.start({
      ...beforeRating,
      placeName: beforeRating.placeName.trim(),
      note: beforeRating.note.trim(),
    });
  };

  const handleSaveAfterRating = async (): Promise<void> => {
    if (!isValidAfterRating(afterRating)) {
      setFormError("数値評価は1〜10の整数で入力してください。");
      return;
    }

    setFormError(null);
    const saved = await measurement.saveAfterRating({
      ...afterRating,
      note: afterRating.note.trim(),
    });
    if (saved) {
      setAfterRating(INITIAL_AFTER_RATING);
      setBeforeRating(INITIAL_BEFORE_RATING);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.appName}>環境観測</Text>
          <Text style={styles.subtitle}>
            気圧・位置・環境音・体感を場所ごとに端末内へ保存します。データは自動送信せず、共有操作をした時だけ外部アプリへ渡します。
          </Text>
        </View>

        {measurement.workflowStatus === "before" || measurement.workflowStatus === "saved" ? (
          <BeforeRatingForm
            disabled={!canStart}
            errorMessage={formError ?? measurement.beforeRatingErrorMessage}
            onChange={setBeforeRating}
            value={beforeRating}
          />
        ) : null}

        <View style={styles.panel}>
          <InfoRow label="気圧計" value={formatAvailability(measurement.isAvailable)} />
          <InfoRow label="現在の気圧" value={formatPressure(measurement.latestPressure)} />
          <InfoRow label="測定経過時間" value={formatElapsedTime(measurement.elapsedMs)} />
          <InfoRow label="今回の気圧データ" value={`${measurement.readingCount} 件`} />
        </View>

        <AudioStatusPanel
          elapsedMs={measurement.audioRecordingElapsedMs}
          errorMessage={measurement.audioErrorMessage}
          microphonePermissionStatus={measurement.microphonePermissionStatus}
          status={measurement.audioRecordingStatus}
        />

        {measurement.workflowStatus === "running" ? (
          <View style={styles.panel}>
            <InfoRow label="測定中の場所" value={beforeRating.placeName || "--"} />
            <InfoRow label="場所タイプ" value={formatPlaceType(beforeRating.placeType)} />
            <InfoRow label="測定前の居心地" value={`${beforeRating.comfort} / 10`} />
          </View>
        ) : null}

        <View style={styles.panel}>
          <InfoRow
            label="位置情報"
            value={formatLocationStatus(measurement.locationStatus, hasDisplayedLocation)}
          />
          <InfoRow label="緯度" value={formatCoordinate(displayedLocation?.latitude)} />
          <InfoRow label="経度" value={formatCoordinate(displayedLocation?.longitude)} />
          <InfoRow label="位置精度" value={formatAccuracy(displayedLocation?.accuracy)} />
          {!hasDisplayedLocation ? (
            <Text style={styles.emptyLocationText}>このセッションでは位置情報を取得できていません。</Text>
          ) : null}
        </View>

        {measurement.workflowStatus === "after" ? (
          <AfterRatingForm
            errorMessage={formError ?? measurement.afterRatingErrorMessage}
            onChange={setAfterRating}
            value={afterRating}
          />
        ) : null}

        <View style={styles.buttonRow}>
          <Pressable
            accessibilityRole="button"
            disabled={!canStart}
            onPress={() => void handleStart()}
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

        {measurement.workflowStatus === "after" ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void handleSaveAfterRating()}
            style={[styles.button, styles.saveButton]}>
            <Text style={styles.buttonText}>評価を保存</Text>
          </Pressable>
        ) : null}

        <View style={styles.panel}>
          <Text style={styles.panelTitle}>最新の場所記録</Text>
          <InfoRow label="場所名" value={measurement.latestSession?.placeName ?? "なし"} />
          <InfoRow
            label="場所タイプ"
            value={formatPlaceType(measurement.latestSession?.placeType)}
          />
          <InfoRow
            label="測定時間"
            value={
              measurement.latestSession?.endedAt
                ? formatElapsedTime(
                    Math.max(0, measurement.latestSession.endedAt - measurement.latestSession.startedAt)
                  )
                : "--"
            }
          />
          <InfoRow
            label="測定前後の居心地"
            value={`${latestBeforeComfort ?? "--"} / ${latestAfterComfort ?? "--"}`}
          />
          <InfoRow
            label="気圧データ"
            value={measurement.latestSession ? `${measurement.latestSession.readingCount} 件` : "なし"}
          />
          <InfoRow
            label="緯度・経度"
            value={`${formatCoordinate(measurement.latestSession?.location?.latitude)}, ${formatCoordinate(
              measurement.latestSession?.location?.longitude
            )}`}
          />
          <InfoRow
            label="測定後評価"
            value={measurement.latestSession?.ratings.after ? "保存済み" : "未保存"}
          />
          <InfoRow
            label="環境音"
            value={measurement.latestSession?.recording ? "保存済み" : "なし"}
          />
        </View>

        <SessionSharePanel
          disabled={measurement.status === "running" || measurement.isAudioRecording}
          session={measurement.latestSession}
        />

        {measurement.latestSession?.recording ? (
          <RecordingPlayer
            disabled={measurement.isAudioRecording}
            recording={measurement.latestSession.recording}
          />
        ) : null}

        {hasError ? (
          <View style={styles.messageBox}>
            <Text style={styles.messageTitle}>保存・取得時の問題</Text>
            {measurement.errorMessage ? (
              <Text style={styles.messageText}>測定: {measurement.errorMessage}</Text>
            ) : null}
            {measurement.locationErrorMessage ? (
              <Text style={styles.messageText}>位置情報: {measurement.locationErrorMessage}</Text>
            ) : null}
            {measurement.audioErrorMessage ? (
              <Text style={styles.messageText}>環境音: {measurement.audioErrorMessage}</Text>
            ) : null}
          </View>
        ) : null}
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
  panelTitle: {
    color: "#17221c",
    fontSize: 18,
    fontWeight: "700",
    paddingHorizontal: 16,
    paddingTop: 16,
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
  emptyLocationText: {
    color: "#5e6e64",
    fontSize: 14,
    lineHeight: 20,
    padding: 16,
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
  saveButton: {
    backgroundColor: "#315f87",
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
    color: "#93443c",
    fontSize: 14,
    fontWeight: "700",
  },
  messageText: {
    color: "#17221c",
    fontSize: 15,
    lineHeight: 22,
  },
});
