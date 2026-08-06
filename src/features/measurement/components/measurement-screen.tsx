import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AfterRatingForm } from "@/src/features/measurement/components/after-rating-form";
import { AudioStatusPanel } from "@/src/features/measurement/components/audio-status-panel";
import { BeforeRatingForm } from "@/src/features/measurement/components/before-rating-form";
import { RecordingPlayer } from "@/src/features/measurement/components/recording-player";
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
    return "\u78ba\u8a8d\u4e2d";
  }

  return isAvailable ? "\u5229\u7528\u53ef\u80fd" : "\u5229\u7528\u4e0d\u53ef";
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
      return "\u53d6\u5f97\u4e2d";
    case "success":
      return "\u53d6\u5f97\u6e08\u307f";
    case "permission-denied":
      return "\u6a29\u9650\u306a\u3057";
    case "failed":
      return "\u53d6\u5f97\u5931\u6557";
    default:
      return hasSavedLocation ? "\u53d6\u5f97\u6e08\u307f" : "\u672a\u53d6\u5f97";
  }
}

function formatPlaceType(placeType: PlaceType | null | undefined): string {
  switch (placeType) {
    case "river":
      return "\u5ddd\u8fba";
    case "park":
      return "\u516c\u5712";
    case "city":
      return "\u90fd\u5e02";
    case "indoor":
      return "\u5c4b\u5185";
    case "other":
      return "\u305d\u306e\u4ed6";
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

  const handleStart = async (): Promise<void> => {
    if (!beforeRating.placeName.trim()) {
      setFormError("\u5834\u6240\u306e\u540d\u524d\u306f\u5fc5\u9808\u3067\u3059\u3002");
      return;
    }

    if (!isValidBeforeRating(beforeRating)) {
      setFormError("\u6570\u5024\u8a55\u4fa1\u306f1\u301c10\u306e\u6574\u6570\u3067\u5165\u529b\u3057\u3066\u304f\u3060\u3055\u3044\u3002");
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
      setFormError("\u6570\u5024\u8a55\u4fa1\u306f1\u301c10\u306e\u6574\u6570\u3067\u5165\u529b\u3057\u3066\u304f\u3060\u3055\u3044\u3002");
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
          <Text style={styles.appName}>{"\u74b0\u5883\u89b3\u6e2c"}</Text>
          <Text style={styles.subtitle}>
            {
              "\u6c17\u5727\u30fb\u4f4d\u7f6e\u60c5\u5831\u30fb\u4e3b\u89b3\u8a55\u4fa1\u3092\u540c\u3058\u6e2c\u5b9a\u30bb\u30c3\u30b7\u30e7\u30f3\u306b\u4fdd\u5b58\u3057\u307e\u3059\u3002"
            }
          </Text>
        </View>

        {(measurement.workflowStatus === "before" || measurement.workflowStatus === "saved") ? (
          <BeforeRatingForm
            disabled={!canStart}
            errorMessage={formError ?? measurement.beforeRatingErrorMessage}
            onChange={setBeforeRating}
            value={beforeRating}
          />
        ) : null}

        <View style={styles.panel}>
          <InfoRow label={"\u6c17\u5727\u8a08\u306e\u5229\u7528\u53ef\u5426"} value={formatAvailability(measurement.isAvailable)} />
          <InfoRow label={"\u73fe\u5728\u306e\u6c17\u5727"} value={formatPressure(measurement.latestPressure)} />
          <InfoRow label={"\u6e2c\u5b9a\u7d4c\u904e\u6642\u9593"} value={formatElapsedTime(measurement.elapsedMs)} />
          <InfoRow label={"\u4eca\u56de\u53d6\u5f97\u3057\u305f\u6c17\u5727\u30c7\u30fc\u30bf\u4ef6\u6570"} value={`${measurement.readingCount} \u4ef6`} />
        </View>

        <AudioStatusPanel
          elapsedMs={measurement.audioRecordingElapsedMs}
          errorMessage={measurement.audioErrorMessage}
          microphonePermissionStatus={measurement.microphonePermissionStatus}
          status={measurement.audioRecordingStatus}
        />

        {measurement.workflowStatus === "running" ? (
          <View style={styles.panel}>
            <InfoRow label={"\u6e2c\u5b9a\u524d\u306e\u5834\u6240\u540d"} value={beforeRating.placeName || "--"} />
            <InfoRow label={"\u5834\u6240\u30bf\u30a4\u30d7"} value={formatPlaceType(beforeRating.placeType)} />
            <InfoRow label={"\u6e2c\u5b9a\u524d\u306e\u5c45\u5fc3\u5730"} value={`${beforeRating.comfort} / 10`} />
          </View>
        ) : null}

        <View style={styles.panel}>
          <InfoRow
            label={"\u4f4d\u7f6e\u60c5\u5831\u306e\u72b6\u614b"}
            value={formatLocationStatus(measurement.locationStatus, hasDisplayedLocation)}
          />
          <InfoRow label={"\u7def\u5ea6"} value={formatCoordinate(displayedLocation?.latitude)} />
          <InfoRow label={"\u7d4c\u5ea6"} value={formatCoordinate(displayedLocation?.longitude)} />
          <InfoRow label={"\u4f4d\u7f6e\u7cbe\u5ea6"} value={formatAccuracy(displayedLocation?.accuracy)} />
          {!hasDisplayedLocation ? (
            <Text style={styles.emptyLocationText}>
              {"\u3053\u306e\u30bb\u30c3\u30b7\u30e7\u30f3\u3067\u306f\u4f4d\u7f6e\u60c5\u5831\u3092\u53d6\u5f97\u3067\u304d\u307e\u305b\u3093\u3067\u3057\u305f"}
            </Text>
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
            <Text style={styles.buttonText}>{"\u6e2c\u5b9a\u958b\u59cb"}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={!canStop}
            onPress={() => void measurement.stop()}
            style={[styles.button, styles.stopButton, !canStop && styles.disabledButton]}>
            <Text style={styles.buttonText}>{"\u6e2c\u5b9a\u505c\u6b62"}</Text>
          </Pressable>
        </View>

        {measurement.workflowStatus === "after" ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void handleSaveAfterRating()}
            style={[styles.button, styles.saveButton]}>
            <Text style={styles.buttonText}>{"\u8a55\u4fa1\u3092\u4fdd\u5b58"}</Text>
          </Pressable>
        ) : null}

        <View style={styles.panel}>
          <InfoRow
            label={"\u6700\u5f8c\u306b\u4fdd\u5b58\u3057\u305f\u30bb\u30c3\u30b7\u30e7\u30f3\u306eID"}
            value={measurement.latestSession ? `${measurement.latestSession.sessionId}` : "\u306a\u3057"}
          />
          <InfoRow
            label={"\u5834\u6240\u540d"}
            value={measurement.latestSession?.placeName ?? "\u306a\u3057"}
          />
          <InfoRow
            label={"\u5834\u6240\u30bf\u30a4\u30d7"}
            value={formatPlaceType(measurement.latestSession?.placeType)}
          />
          <InfoRow
            label={"\u6e2c\u5b9a\u6642\u9593"}
            value={
              measurement.latestSession?.endedAt
                ? formatElapsedTime(
                    Math.max(0, measurement.latestSession.endedAt - measurement.latestSession.startedAt)
                  )
                : "--"
            }
          />
          <InfoRow
            label={"\u6e2c\u5b9a\u524d\u5f8c\u306e\u5c45\u5fc3\u5730"}
            value={`${latestBeforeComfort ?? "--"} / ${latestAfterComfort ?? "--"}`}
          />
          <InfoRow
            label={"\u6c17\u5727\u30c7\u30fc\u30bf\u4ef6\u6570"}
            value={measurement.latestSession ? `${measurement.latestSession.readingCount} \u4ef6` : "\u306a\u3057"}
          />
          <InfoRow
            label={"\u7def\u5ea6\u30fb\u7d4c\u5ea6"}
            value={`${formatCoordinate(measurement.latestSession?.location?.latitude)}, ${formatCoordinate(
              measurement.latestSession?.location?.longitude
            )}`}
          />
          <InfoRow
            label={"\u6e2c\u5b9a\u5f8c\u8a55\u4fa1\u306e\u4fdd\u5b58"}
            value={measurement.latestSession?.ratings.after ? "\u4fdd\u5b58\u6e08\u307f" : "\u672a\u4fdd\u5b58"}
          />
          <InfoRow
            label={"\u74b0\u5883\u97f3"}
            value={measurement.latestSession?.recording ? "\u4fdd\u5b58\u6e08\u307f" : "\u306a\u3057"}
          />
        </View>

        {measurement.latestSession?.recording ? (
          <RecordingPlayer
            disabled={measurement.isAudioRecording}
            recording={measurement.latestSession.recording}
          />
        ) : null}

        <View style={styles.messageBox}>
          <Text style={styles.messageTitle}>{"\u6c17\u5727\u30fbSQLite\u30a8\u30e9\u30fc"}</Text>
          <Text style={styles.messageText}>{measurement.errorMessage ?? "\u30a8\u30e9\u30fc\u306f\u3042\u308a\u307e\u305b\u3093\u3002"}</Text>
        </View>

        <View style={styles.messageBox}>
          <Text style={styles.messageTitle}>{"GPS\u30a8\u30e9\u30fc"}</Text>
          <Text style={styles.messageText}>
            {measurement.locationErrorMessage ?? "GPS\u30a8\u30e9\u30fc\u306f\u3042\u308a\u307e\u305b\u3093\u3002"}
          </Text>
        </View>

        <View style={styles.messageBox}>
          <Text style={styles.messageTitle}>{"\u97f3\u58f0\u30a8\u30e9\u30fc"}</Text>
          <Text style={styles.messageText}>
            {measurement.audioErrorMessage ?? "\u97f3\u58f0\u30a8\u30e9\u30fc\u306f\u3042\u308a\u307e\u305b\u3093\u3002"}
          </Text>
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
