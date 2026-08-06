import { useCallback, useMemo, useRef, useState } from "react";
import {
  RecordingPresets,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";

import { RecordingFileRepository } from "@/src/database/recording-file-repository";
import { AudioFileService } from "@/src/services/audio/audio-file-service";
import type {
  MicrophonePermissionStatus,
  RecordingFile,
  RecordingStatus,
} from "@/src/types/recording";
import { getErrorMessage } from "@/src/utils/error-message";

export interface StopAndSaveRecordingResult {
  recording: RecordingFile | null;
  errorMessage: string | null;
}

export interface SessionAudioRecordingState {
  status: RecordingStatus;
  recorderElapsedMs: number;
  microphonePermissionStatus: MicrophonePermissionStatus;
  errorMessage: string | null;
  isRecording: boolean;
  isBusy: boolean;
  checkMicrophonePermission: () => Promise<boolean>;
  startForSession: (sessionId: number) => Promise<boolean>;
  stopAndSaveForSession: (
    sessionId: number,
    stoppedAt: number
  ) => Promise<StopAndSaveRecordingResult>;
}

function getPermissionStatus(granted: boolean, status: string): MicrophonePermissionStatus {
  if (granted) {
    return "granted";
  }

  return status === "denied" ? "denied" : "unknown";
}

export function useSessionAudioRecording(): SessionAudioRecordingState {
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder, 500);
  const fileService = useMemo(() => new AudioFileService(), []);
  const repository = useMemo(() => new RecordingFileRepository(), []);
  const [status, setStatus] = useState<RecordingStatus>("idle");
  const [microphonePermissionStatus, setMicrophonePermissionStatus] =
    useState<MicrophonePermissionStatus>("unknown");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const startingRef = useRef(false);
  const stoppingRef = useRef(false);
  const hasActiveRecordingRef = useRef(false);

  const checkMicrophonePermission = useCallback(async (): Promise<boolean> => {
    setErrorMessage(null);

    try {
      setStatus("checking-permission");
      const currentPermission = await getRecordingPermissionsAsync();
      let granted = currentPermission.granted;
      let nextPermissionStatus = getPermissionStatus(
        currentPermission.granted,
        currentPermission.status
      );

      if (!granted && currentPermission.canAskAgain) {
        const requestedPermission = await requestRecordingPermissionsAsync();
        granted = requestedPermission.granted;
        nextPermissionStatus = getPermissionStatus(
          requestedPermission.granted,
          requestedPermission.status
        );
      }

      setMicrophonePermissionStatus(nextPermissionStatus);

      if (!granted) {
        setStatus("permission-denied");
        setErrorMessage(
          "\u30de\u30a4\u30af\u6a29\u9650\u304c\u306a\u3044\u305f\u3081\u97f3\u58f0\u306f\u8a18\u9332\u3055\u308c\u307e\u305b\u3093"
        );
        return false;
      }

      setStatus("idle");
      return true;
    } catch (error) {
      setStatus("failed");
      setErrorMessage(`\u30de\u30a4\u30af\u6a29\u9650\u78ba\u8a8d\u5931\u6557: ${getErrorMessage(error)}`);
      return false;
    }
  }, []);

  const startForSession = useCallback(
    async (_sessionId: number): Promise<boolean> => {
      if (startingRef.current || stoppingRef.current || hasActiveRecordingRef.current) {
        return false;
      }

      startingRef.current = true;
      setErrorMessage(null);

      try {
        const permissionGranted = await checkMicrophonePermission();
        if (!permissionGranted) {
          return false;
        }

        setStatus("preparing");
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
          allowsBackgroundRecording: false,
        });
        await audioRecorder.prepareToRecordAsync();
        audioRecorder.record();
        hasActiveRecordingRef.current = true;
        setStatus("recording");
        return true;
      } catch (error) {
        hasActiveRecordingRef.current = false;
        setStatus("failed");
        setErrorMessage(`\u9332\u97f3\u958b\u59cb\u5931\u6557: ${getErrorMessage(error)}`);
        return false;
      } finally {
        startingRef.current = false;
      }
    },
    [audioRecorder, checkMicrophonePermission]
  );

  const stopAndSaveForSession = useCallback(
    async (sessionId: number, stoppedAt: number): Promise<StopAndSaveRecordingResult> => {
      if (stoppingRef.current) {
        return {
          recording: null,
          errorMessage: "\u9332\u97f3\u505c\u6b62\u51e6\u7406\u306f\u65e2\u306b\u5b9f\u884c\u4e2d\u3067\u3059\u3002",
        };
      }

      if (!hasActiveRecordingRef.current) {
        return {
          recording: null,
          errorMessage: status === "permission-denied" ? errorMessage : null,
        };
      }

      stoppingRef.current = true;
      setStatus("stopping");

      let temporaryUri: string | null = null;
      let stopErrorMessage: string | null = null;

      try {
        await audioRecorder.stop();
        temporaryUri = audioRecorder.uri ?? recorderState.url;
      } catch (error) {
        temporaryUri = audioRecorder.uri ?? recorderState.url;
        stopErrorMessage = `\u9332\u97f3\u505c\u6b62\u5931\u6557: ${getErrorMessage(error)}`;
      } finally {
        hasActiveRecordingRef.current = false;
      }

      if (!temporaryUri) {
        const message =
          stopErrorMessage ??
          "\u97f3\u58f0URI\u53d6\u5f97\u5931\u6557: \u9332\u97f3\u30d5\u30a1\u30a4\u30eb\u306eURI\u3092\u53d6\u5f97\u3067\u304d\u307e\u305b\u3093\u3067\u3057\u305f\u3002";
        setStatus("failed");
        setErrorMessage(message);
        stoppingRef.current = false;
        return { recording: null, errorMessage: message };
      }

      try {
        const persistedFile = fileService.persistRecording(temporaryUri, sessionId, stoppedAt);
        const recording = await repository.saveRecordingFile({
          sessionId,
          uri: persistedFile.uri,
          fileName: persistedFile.fileName,
          mimeType: persistedFile.mimeType,
          fileExtension: persistedFile.fileExtension,
          durationMs: recorderState.durationMillis || null,
          fileSize: persistedFile.fileSize,
          createdAt: stoppedAt,
        });
        setStatus("saved");
        setErrorMessage(stopErrorMessage);
        return { recording, errorMessage: stopErrorMessage };
      } catch (error) {
        const message = stopErrorMessage
          ? `${stopErrorMessage} / \u9332\u97f3\u4fdd\u5b58\u5931\u6557: ${getErrorMessage(error)}`
          : `\u9332\u97f3\u4fdd\u5b58\u5931\u6557: ${getErrorMessage(error)}`;
        setStatus("failed");
        setErrorMessage(message);
        return { recording: null, errorMessage: message };
      } finally {
        stoppingRef.current = false;
      }
    },
    [
      audioRecorder,
      errorMessage,
      fileService,
      recorderState.durationMillis,
      recorderState.url,
      repository,
      status,
    ]
  );

  return {
    status,
    recorderElapsedMs: recorderState.durationMillis,
    microphonePermissionStatus,
    errorMessage,
    isRecording: status === "recording" || recorderState.isRecording,
    isBusy: startingRef.current || stoppingRef.current || status === "preparing",
    checkMicrophonePermission,
    startForSession,
    stopAndSaveForSession,
  };
}
