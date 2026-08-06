import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";

import type { RecordingFile } from "@/src/types/recording";
import { getErrorMessage } from "@/src/utils/error-message";

interface RecordingPlayerProps {
  recording: RecordingFile;
  disabled: boolean;
}

function formatSeconds(value: number): string {
  const totalSeconds = Math.max(0, Math.floor(value));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export function RecordingPlayer({ recording, disabled }: RecordingPlayerProps) {
  const player = useAudioPlayer({ uri: recording.uri }, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    player.replace({ uri: recording.uri });
    setErrorMessage(null);
  }, [player, recording.uri]);

  const handlePlay = async (): Promise<void> => {
    try {
      setErrorMessage(null);
      if (status.didJustFinish || status.currentTime >= status.duration) {
        await player.seekTo(0);
      }
      player.play();
    } catch (error) {
      setErrorMessage(`\u518d\u751f\u5931\u6557: ${getErrorMessage(error)}`);
    }
  };

  const handlePause = (): void => {
    try {
      setErrorMessage(null);
      player.pause();
    } catch (error) {
      setErrorMessage(`\u4e00\u6642\u505c\u6b62\u5931\u6557: ${getErrorMessage(error)}`);
    }
  };

  const handleRestart = async (): Promise<void> => {
    try {
      setErrorMessage(null);
      await player.seekTo(0);
      player.play();
    } catch (error) {
      setErrorMessage(`\u5148\u982d\u304b\u3089\u518d\u751f\u5931\u6557: ${getErrorMessage(error)}`);
    }
  };

  return (
    <View style={styles.panel}>
      <Text style={styles.title}>{"\u6700\u65b0\u30bb\u30c3\u30b7\u30e7\u30f3\u306e\u74b0\u5883\u97f3"}</Text>
      <Text style={styles.fileName}>{recording.fileName}</Text>
      <View style={styles.timeRow}>
        <Text style={styles.timeText}>{formatSeconds(status.currentTime)}</Text>
        <Text style={styles.timeText}>
          {formatSeconds(status.duration || (recording.durationMs ?? 0) / 1000)}
        </Text>
      </View>
      <View style={styles.buttonRow}>
        <PlayerButton disabled={disabled} label={"\u518d\u751f"} onPress={() => void handlePlay()} />
        <PlayerButton disabled={disabled || !status.playing} label={"\u4e00\u6642\u505c\u6b62"} onPress={handlePause} />
        <PlayerButton disabled={disabled} label={"\u5148\u982d\u304b\u3089"} onPress={() => void handleRestart()} />
      </View>
      {disabled ? (
        <Text style={styles.noteText}>{"\u9332\u97f3\u4e2d\u306f\u518d\u751f\u3067\u304d\u307e\u305b\u3093\u3002"}</Text>
      ) : null}
      {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
    </View>
  );
}

function PlayerButton({
  disabled,
  label,
  onPress,
}: {
  disabled: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled && styles.disabledButton]}>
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
    gap: 10,
    padding: 16,
  },
  title: {
    color: "#17221c",
    fontSize: 18,
    fontWeight: "700",
  },
  fileName: {
    color: "#5e6e64",
    fontSize: 13,
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  timeText: {
    color: "#17221c",
    fontSize: 16,
    fontWeight: "700",
  },
  buttonRow: {
    flexDirection: "row",
    gap: 8,
  },
  button: {
    alignItems: "center",
    backgroundColor: "#315f87",
    borderRadius: 8,
    flex: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 8,
  },
  disabledButton: {
    backgroundColor: "#aab6af",
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  noteText: {
    color: "#5e6e64",
    fontSize: 13,
  },
  errorText: {
    color: "#93443c",
    fontSize: 14,
    lineHeight: 20,
  },
});
