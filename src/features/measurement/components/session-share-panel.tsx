import { useMemo, useState } from "react";
import { Pressable, Share, StyleSheet, Text, View } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import type { LatestSessionSummary } from "@/src/database/measurement-repository";
import { SessionExportRepository } from "@/src/database/session-export-repository";
import { SessionExportService } from "@/src/services/export/session-export-service";
import { getErrorMessage } from "@/src/utils/error-message";

type ShareAction = "ai" | "json" | "csv" | "audio";

interface SessionSharePanelProps {
  session: LatestSessionSummary | null;
  disabled?: boolean;
}

function sanitizeFilePart(value: string | null): string {
  const normalized = value?.trim().replace(/[^a-zA-Z0-9\u3040-\u30ff\u3400-\u9fff_-]+/g, "-");
  return normalized ? normalized.slice(0, 40) : "place";
}

function createShareFile(fileName: string, contents: string): File {
  const directory = new Directory(Paths.cache, "session-exports");
  directory.create({ idempotent: true, intermediates: true });

  const file = new File(directory, fileName);
  file.create();
  file.write(contents);
  return file;
}

async function shareLocalFile(file: File, mimeType: string, dialogTitle: string): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error("この端末ではファイル共有を利用できません。");
  }

  await Sharing.shareAsync(file.uri, {
    dialogTitle,
    mimeType,
  });
}

export function SessionSharePanel({ session, disabled = false }: SessionSharePanelProps) {
  const repository = useMemo(() => new SessionExportRepository(), []);
  const exportService = useMemo(() => new SessionExportService(), []);
  const [busyAction, setBusyAction] = useState<ShareAction | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const hasSession = session !== null;
  const isBusy = busyAction !== null;
  const controlsDisabled = disabled || !hasSession || isBusy;

  const runAction = async (action: ShareAction, operation: () => Promise<void>): Promise<void> => {
    if (!session || controlsDisabled) {
      return;
    }

    setBusyAction(action);
    setMessage(null);

    try {
      await operation();
      setMessage("共有画面を開きました。送信先は自分で選べます。");
    } catch (error) {
      setMessage(`共有できませんでした: ${getErrorMessage(error)}`);
    } finally {
      setBusyAction(null);
    }
  };

  const loadBundle = async () => {
    if (!session) {
      throw new Error("共有できる場所記録がありません。");
    }

    const readings = await repository.getReadingsForSession(session.sessionId);
    return exportService.createBundle(session, readings);
  };

  const handleShareAiText = (): Promise<void> =>
    runAction("ai", async () => {
      const bundle = await loadBundle();
      await Share.share({
        title: `${session?.placeName ?? "場所"}の観測データ`,
        message: bundle.aiText,
      });
    });

  const handleShareJson = (): Promise<void> =>
    runAction("json", async () => {
      const bundle = await loadBundle();
      const fileName = `${sanitizeFilePart(session?.placeName ?? null)}-${
        session?.startedAt ?? "session"
      }-${Date.now()}.json`;
      const file = createShareFile(fileName, bundle.json);
      await shareLocalFile(file, "application/json", "観測データをJSONで共有");
    });

  const handleShareCsv = (): Promise<void> =>
    runAction("csv", async () => {
      const bundle = await loadBundle();
      const fileName = `${sanitizeFilePart(session?.placeName ?? null)}-${
        session?.startedAt ?? "session"
      }-${Date.now()}-readings.csv`;
      const file = createShareFile(fileName, bundle.csv);
      await shareLocalFile(file, "text/csv", "時系列データをCSVで共有");
    });

  const handleShareAudio = (): Promise<void> =>
    runAction("audio", async () => {
      const recording = session?.recording;
      if (!recording) {
        throw new Error("共有できる環境音録音がありません。");
      }

      const available = await Sharing.isAvailableAsync();
      if (!available) {
        throw new Error("この端末では録音ファイルを共有できません。");
      }

      await Sharing.shareAsync(recording.uri, {
        dialogTitle: "環境音を共有",
        mimeType: recording.mimeType ?? "audio/mp4",
        UTI: "public.mpeg-4-audio",
      });
    });

  return (
    <View style={styles.panel}>
      <Text style={styles.title}>外部AI・別アプリで使う</Text>
      <Text style={styles.description}>
        データは端末内に保存されたままです。ボタンを押した時だけ、共有先を自分で選びます。
      </Text>

      <View style={styles.buttonGrid}>
        <ShareButton
          disabled={controlsDisabled}
          label={busyAction === "ai" ? "準備中" : "AIへ送る"}
          onPress={() => void handleShareAiText()}
          primary
        />
        <ShareButton
          disabled={controlsDisabled}
          label={busyAction === "json" ? "準備中" : "JSON共有"}
          onPress={() => void handleShareJson()}
        />
        <ShareButton
          disabled={controlsDisabled}
          label={busyAction === "csv" ? "準備中" : "気圧CSV共有"}
          onPress={() => void handleShareCsv()}
        />
        <ShareButton
          disabled={controlsDisabled || !session?.recording}
          label={busyAction === "audio" ? "準備中" : "録音共有"}
          onPress={() => void handleShareAudio()}
        />
      </View>

      {!hasSession ? <Text style={styles.note}>測定を保存すると共有できます。</Text> : null}
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

function ShareButton({
  disabled,
  label,
  onPress,
  primary = false,
}: {
  disabled: boolean;
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        primary ? styles.primaryButton : styles.secondaryButton,
        disabled && styles.disabledButton,
      ]}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: "#ffffff",
    borderColor: "#d8e1db",
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
    padding: 16,
  },
  title: {
    color: "#17221c",
    fontSize: 18,
    fontWeight: "700",
  },
  description: {
    color: "#56665d",
    fontSize: 14,
    lineHeight: 21,
  },
  buttonGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  button: {
    alignItems: "center",
    borderRadius: 8,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 12,
    width: "48%",
  },
  primaryButton: {
    backgroundColor: "#246b53",
  },
  secondaryButton: {
    backgroundColor: "#315f87",
  },
  disabledButton: {
    backgroundColor: "#aab6af",
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  note: {
    color: "#5e6e64",
    fontSize: 13,
  },
  message: {
    color: "#39483f",
    fontSize: 13,
    lineHeight: 19,
  },
});
