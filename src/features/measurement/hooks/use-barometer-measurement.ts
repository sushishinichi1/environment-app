import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  type LatestSessionSummary,
  MeasurementRepository,
  type SessionLocation,
} from "@/src/database/measurement-repository";
import { SubjectiveRatingRepository } from "@/src/database/subjective-rating-repository";
import { useSessionAudioRecording } from "@/src/features/measurement/hooks/use-session-audio-recording";
import { PhoneBarometerSource } from "@/src/sensors/phone/phone-barometer-source";
import { LocationService } from "@/src/services/location/location-service";
import type { SensorReading } from "@/src/sensors/types";
import type { MicrophonePermissionStatus, RecordingStatus } from "@/src/types/recording";
import type { AfterRatingInput, BeforeRatingInput } from "@/src/types/subjective-rating";
import { getErrorMessage } from "@/src/utils/error-message";

type MeasurementStatus = "idle" | "initializing" | "running" | "stopping" | "unavailable";
export type MeasurementWorkflowStatus = "before" | "running" | "after" | "saved";
export type MeasurementLocationStatus =
  | "not-requested"
  | "loading"
  | "success"
  | "permission-denied"
  | "failed";

export interface BarometerMeasurementState {
  status: MeasurementStatus;
  workflowStatus: MeasurementWorkflowStatus;
  isAvailable: boolean | null;
  sqliteReady: boolean;
  latestPressure: number | null;
  elapsedMs: number;
  readingCount: number;
  errorMessage: string | null;
  beforeRatingErrorMessage: string | null;
  afterRatingErrorMessage: string | null;
  locationStatus: MeasurementLocationStatus;
  currentSessionLocation: SessionLocation | null;
  locationErrorMessage: string | null;
  latestSession: LatestSessionSummary | null;
  audioRecordingStatus: RecordingStatus;
  audioRecordingElapsedMs: number;
  microphonePermissionStatus: MicrophonePermissionStatus;
  audioErrorMessage: string | null;
  isAudioRecording: boolean;
  start: (beforeRating: BeforeRatingInput) => Promise<void>;
  stop: () => Promise<void>;
  saveAfterRating: (afterRating: AfterRatingInput) => Promise<boolean>;
}

export function useBarometerMeasurement(): BarometerMeasurementState {
  const source = useMemo(() => new PhoneBarometerSource(), []);
  const repository = useMemo(() => new MeasurementRepository(), []);
  const ratingRepository = useMemo(() => new SubjectiveRatingRepository(), []);
  const locationService = useMemo(() => new LocationService(), []);
  const audioRecording = useSessionAudioRecording();
  const [status, setStatus] = useState<MeasurementStatus>("initializing");
  const [workflowStatus, setWorkflowStatus] = useState<MeasurementWorkflowStatus>("before");
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [sqliteReady, setSqliteReady] = useState(false);
  const [latestPressure, setLatestPressure] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [readingCount, setReadingCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [beforeRatingErrorMessage, setBeforeRatingErrorMessage] = useState<string | null>(null);
  const [afterRatingErrorMessage, setAfterRatingErrorMessage] = useState<string | null>(null);
  const [locationStatus, setLocationStatus] =
    useState<MeasurementLocationStatus>("not-requested");
  const [currentSessionLocation, setCurrentSessionLocation] =
    useState<SessionLocation | null>(null);
  const [locationErrorMessage, setLocationErrorMessage] = useState<string | null>(null);
  const [latestSession, setLatestSession] = useState<LatestSessionSummary | null>(null);

  const mountedRef = useRef(true);
  const sessionIdRef = useRef<number | null>(null);
  const stoppedSessionIdRef = useRef<number | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const stoppingRef = useRef(false);
  const startingRef = useRef(false);

  const setLatestSessionIfMounted = useCallback((summary: LatestSessionSummary | null) => {
    if (mountedRef.current) {
      setLatestSession(summary);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    async function initialize(): Promise<void> {
      try {
        await repository.initialize();
        const [available, summary] = await Promise.all([
          source.isAvailable(),
          repository.getLatestSessionSummary(),
        ]);

        if (!mountedRef.current) {
          return;
        }

        setIsAvailable(available);
        setLatestSession(summary);
        setSqliteReady(true);
        setStatus(available ? "idle" : "unavailable");
        setErrorMessage(available ? null : "\u6c17\u5727\u8a08\u304c\u5229\u7528\u3067\u304d\u307e\u305b\u3093\u3002");
      } catch (error) {
        if (!mountedRef.current) {
          return;
        }

        setSqliteReady(false);
        setStatus("unavailable");
        setErrorMessage(`SQLite\u521d\u671f\u5316\u5931\u6557: ${getErrorMessage(error)}`);
      }
    }

    void initialize();

    return () => {
      mountedRef.current = false;
      void source.stop();
    };
  }, [repository, source]);

  useEffect(() => {
    if (status !== "running") {
      return;
    }

    const timerId = setInterval(() => {
      const startedAt = startedAtRef.current;
      if (startedAt !== null) {
        setElapsedMs(Math.max(0, Date.now() - startedAt));
      }
    }, 1000);

    return () => {
      clearInterval(timerId);
    };
  }, [status]);

  const captureSessionLocation = useCallback(
    async (sessionId: number) => {
      if (mountedRef.current) {
        setLocationStatus("loading");
        setLocationErrorMessage(null);
      }

      const result = await locationService.getCurrentLocationOnce();

      if (result.status === "success") {
        try {
          await repository.updateSessionLocation(sessionId, result.location);
          const summary = await repository.getLatestSessionSummary();

          if (mountedRef.current) {
            setCurrentSessionLocation(result.location);
            setLocationStatus("success");
            setLocationErrorMessage(null);
            setLatestSession(summary);
          }
        } catch (error) {
          if (mountedRef.current) {
            setLocationStatus("failed");
            setLocationErrorMessage(
              `\u4f4d\u7f6e\u60c5\u5831\u306e\u4fdd\u5b58\u306b\u5931\u6557\u3057\u307e\u3057\u305f: ${getErrorMessage(error)}`
            );
          }
        }
        return;
      }

      if (!mountedRef.current) {
        return;
      }

      setLocationStatus(result.reason === "permission-denied" ? "permission-denied" : "failed");
      setLocationErrorMessage(result.message);
    },
    [locationService, repository]
  );

  const refreshLatestSession = useCallback(async () => {
    const summary = await repository.getLatestSessionSummary();
    setLatestSessionIfMounted(summary);
  }, [repository, setLatestSessionIfMounted]);

  const stop = useCallback(async () => {
    if (stoppingRef.current || sessionIdRef.current === null) {
      return;
    }

    stoppingRef.current = true;
    setStatus("stopping");
    const sessionId = sessionIdRef.current;
    const stoppedAt = Date.now();

    try {
      try {
        await source.stop();
      } catch (error) {
        setErrorMessage(`気圧購読停止失敗: ${getErrorMessage(error)}`);
      }

      try {
        await saveQueueRef.current;
      } catch (error) {
        setErrorMessage(`気圧保存キュー待機失敗: ${getErrorMessage(error)}`);
      }

      await audioRecording.stopAndSaveForSession(sessionId, stoppedAt);

      const summary = await repository.finishSession(sessionId, stoppedAt, "stopped");
      setLatestSessionIfMounted(summary);
      sessionIdRef.current = null;
      stoppedSessionIdRef.current = sessionId;
      startedAtRef.current = null;
      setStatus(isAvailable === false ? "unavailable" : "idle");
      setWorkflowStatus("after");
    } catch (error) {
      try {
        await source.stop();
      } finally {
        setErrorMessage(`\u6e2c\u5b9a\u505c\u6b62\u5931\u6557: ${getErrorMessage(error)}`);
        setStatus(isAvailable === false ? "unavailable" : "idle");
      }
    } finally {
      stoppingRef.current = false;
    }
  }, [audioRecording, isAvailable, repository, setLatestSessionIfMounted, source]);

  const saveReading = useCallback(
    (reading: SensorReading) => {
      saveQueueRef.current = saveQueueRef.current
        .catch(() => undefined)
        .then(async () => {
          const sessionId = sessionIdRef.current;
          if (sessionId === null) {
            return;
          }

          await repository.insertReading(sessionId, reading);
        })
        .catch((error: unknown) => {
          if (mountedRef.current) {
            setErrorMessage(`\u6c17\u5727\u4fdd\u5b58\u5931\u6557: ${getErrorMessage(error)}`);
          }
        });
    },
    [repository]
  );

  const start = useCallback(
    async (beforeRating: BeforeRatingInput) => {
      if (startingRef.current || status === "running" || status === "stopping") {
        return;
      }

      if (!sqliteReady) {
        setErrorMessage(
          "SQLite\u521d\u671f\u5316\u5931\u6557: \u30c7\u30fc\u30bf\u30d9\u30fc\u30b9\u306e\u6e96\u5099\u304c\u5b8c\u4e86\u3057\u3066\u3044\u307e\u305b\u3093\u3002"
        );
        return;
      }

      if (isAvailable === false) {
        setErrorMessage("\u6c17\u5727\u8a08\u304c\u5229\u7528\u3067\u304d\u307e\u305b\u3093\u3002");
        return;
      }

      startingRef.current = true;
      setErrorMessage(null);
      setBeforeRatingErrorMessage(null);
      setAfterRatingErrorMessage(null);
      setLocationErrorMessage(null);
      setLocationStatus("not-requested");
      setCurrentSessionLocation(null);
      setLatestPressure(null);
      setElapsedMs(0);
      setReadingCount(0);

      const startedAt = Date.now();

      try {
        await audioRecording.checkMicrophonePermission();

        const available = await source.isAvailable();
        setIsAvailable(available);
        if (!available) {
          setStatus("unavailable");
          setErrorMessage("\u6c17\u5727\u8a08\u304c\u5229\u7528\u3067\u304d\u307e\u305b\u3093\u3002");
          return;
        }

        const sessionId = await repository.createSession(startedAt);
        try {
          await ratingRepository.saveBeforeRating(sessionId, beforeRating);
        } catch (error) {
          await repository.finishSession(sessionId, Date.now(), "error");
          setBeforeRatingErrorMessage(
            `\u6e2c\u5b9a\u524d\u8a55\u4fa1\u306e\u4fdd\u5b58\u5931\u6557: ${getErrorMessage(error)}`
          );
          return;
        }

        sessionIdRef.current = sessionId;
        stoppedSessionIdRef.current = null;
        startedAtRef.current = startedAt;
        saveQueueRef.current = Promise.resolve();

        await source.start(startedAt, (reading) => {
          if (!mountedRef.current) {
            return;
          }

          setLatestPressure(reading.value);
          setElapsedMs(reading.elapsedMs);
          setReadingCount((count) => count + 1);
          saveReading(reading);
        });

        void audioRecording.startForSession(sessionId);

        setStatus("running");
        setWorkflowStatus("running");
        await refreshLatestSession();
        void captureSessionLocation(sessionId);
      } catch (error) {
        await source.stop();
        if (sessionIdRef.current !== null) {
          try {
            await repository.finishSession(sessionIdRef.current, Date.now(), "error");
          } catch {
            // The start failure is the primary error shown to the user.
          }
        }

        sessionIdRef.current = null;
        stoppedSessionIdRef.current = null;
        startedAtRef.current = null;
        setStatus("idle");
        setWorkflowStatus("before");
        setErrorMessage(`\u6e2c\u5b9a\u958b\u59cb\u5931\u6557: ${getErrorMessage(error)}`);
      } finally {
        startingRef.current = false;
      }
    },
    [
      audioRecording,
      captureSessionLocation,
      isAvailable,
      ratingRepository,
      refreshLatestSession,
      repository,
      saveReading,
      source,
      sqliteReady,
      status,
    ]
  );

  const saveAfterRating = useCallback(
    async (afterRating: AfterRatingInput): Promise<boolean> => {
      const sessionId = stoppedSessionIdRef.current;
      if (sessionId === null) {
        setAfterRatingErrorMessage(
          "\u6e2c\u5b9a\u5f8c\u8a55\u4fa1\u3092\u4fdd\u5b58\u3067\u304d\u308b\u30bb\u30c3\u30b7\u30e7\u30f3\u304c\u3042\u308a\u307e\u305b\u3093\u3002"
        );
        return false;
      }

      try {
        setAfterRatingErrorMessage(null);
        await ratingRepository.saveAfterRating(sessionId, afterRating);
        await refreshLatestSession();
        stoppedSessionIdRef.current = null;
        setWorkflowStatus("saved");
        return true;
      } catch (error) {
        setAfterRatingErrorMessage(
          `\u6e2c\u5b9a\u5f8c\u8a55\u4fa1\u306e\u4fdd\u5b58\u5931\u6557: ${getErrorMessage(error)}`
        );
        return false;
      }
    },
    [ratingRepository, refreshLatestSession]
  );

  return {
    status,
    workflowStatus,
    isAvailable,
    sqliteReady,
    latestPressure,
    elapsedMs,
    readingCount,
    errorMessage,
    beforeRatingErrorMessage,
    afterRatingErrorMessage,
    locationStatus,
    currentSessionLocation,
    locationErrorMessage,
    latestSession,
    audioRecordingStatus: audioRecording.status,
    audioRecordingElapsedMs: audioRecording.recorderElapsedMs,
    microphonePermissionStatus: audioRecording.microphonePermissionStatus,
    audioErrorMessage: audioRecording.errorMessage,
    isAudioRecording: audioRecording.isRecording,
    start,
    stop,
    saveAfterRating,
  };
}
