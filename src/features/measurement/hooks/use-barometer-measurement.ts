import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  type LatestSessionSummary,
  MeasurementRepository,
} from "@/src/database/measurement-repository";
import { PhoneBarometerSource } from "@/src/sensors/phone/phone-barometer-source";
import type { SensorReading } from "@/src/sensors/types";
import { getErrorMessage } from "@/src/utils/error-message";

type MeasurementStatus = "idle" | "initializing" | "running" | "stopping" | "unavailable";

export interface BarometerMeasurementState {
  status: MeasurementStatus;
  isAvailable: boolean | null;
  sqliteReady: boolean;
  latestPressure: number | null;
  elapsedMs: number;
  readingCount: number;
  errorMessage: string | null;
  latestSession: LatestSessionSummary | null;
  start: () => Promise<void>;
  stop: () => Promise<void>;
}

export function useBarometerMeasurement(): BarometerMeasurementState {
  const source = useMemo(() => new PhoneBarometerSource(), []);
  const repository = useMemo(() => new MeasurementRepository(), []);
  const [status, setStatus] = useState<MeasurementStatus>("initializing");
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [sqliteReady, setSqliteReady] = useState(false);
  const [latestPressure, setLatestPressure] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [readingCount, setReadingCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [latestSession, setLatestSession] = useState<LatestSessionSummary | null>(null);

  const sessionIdRef = useRef<number | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const stoppingRef = useRef(false);

  useEffect(() => {
    let mounted = true;

    async function initialize(): Promise<void> {
      try {
        await repository.initialize();
        const [available, summary] = await Promise.all([
          source.isAvailable(),
          repository.getLatestSessionSummary(),
        ]);

        if (!mounted) {
          return;
        }

        setIsAvailable(available);
        setLatestSession(summary);
        setSqliteReady(true);
        setStatus(available ? "idle" : "unavailable");
        setErrorMessage(available ? null : "気圧計が利用できません。");
      } catch (error) {
        if (!mounted) {
          return;
        }

        setSqliteReady(false);
        setStatus("unavailable");
        setErrorMessage(`SQLite初期化失敗: ${getErrorMessage(error)}`);
      }
    }

    void initialize();

    return () => {
      mounted = false;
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

  const refreshLatestSession = useCallback(async () => {
    const summary = await repository.getLatestSessionSummary();
    setLatestSession(summary);
  }, [repository]);

  const stop = useCallback(async () => {
    if (stoppingRef.current || sessionIdRef.current === null) {
      return;
    }

    stoppingRef.current = true;
    setStatus("stopping");
    const sessionId = sessionIdRef.current;

    try {
      await source.stop();
      await saveQueueRef.current;

      const summary = await repository.finishSession(sessionId, Date.now(), "stopped");
      setLatestSession(summary);
      sessionIdRef.current = null;
      startedAtRef.current = null;
      setStatus(isAvailable === false ? "unavailable" : "idle");
    } catch (error) {
      try {
        await source.stop();
      } finally {
        setErrorMessage(`測定停止失敗: ${getErrorMessage(error)}`);
        setStatus(isAvailable === false ? "unavailable" : "idle");
      }
    } finally {
      stoppingRef.current = false;
    }
  }, [isAvailable, repository, source]);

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
          setErrorMessage(`データ保存失敗: ${getErrorMessage(error)}`);
        });
    },
    [repository]
  );

  const start = useCallback(async () => {
    if (status === "running" || status === "stopping") {
      return;
    }

    if (!sqliteReady) {
      setErrorMessage("SQLite初期化失敗: データベースの準備が完了していません。");
      return;
    }

    if (isAvailable === false) {
      setErrorMessage("気圧計が利用できません。");
      return;
    }

    setErrorMessage(null);
    setLatestPressure(null);
    setElapsedMs(0);
    setReadingCount(0);

    const startedAt = Date.now();

    try {
      const available = await source.isAvailable();
      setIsAvailable(available);
      if (!available) {
        setStatus("unavailable");
        setErrorMessage("気圧計が利用できません。");
        return;
      }

      const sessionId = await repository.createSession(startedAt);
      sessionIdRef.current = sessionId;
      startedAtRef.current = startedAt;
      saveQueueRef.current = Promise.resolve();

      await source.start(startedAt, (reading) => {
        setLatestPressure(reading.value);
        setElapsedMs(reading.elapsedMs);
        setReadingCount((count) => count + 1);
        saveReading(reading);
      });

      setStatus("running");
      await refreshLatestSession();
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
      startedAtRef.current = null;
      setStatus("idle");
      setErrorMessage(`測定開始失敗: ${getErrorMessage(error)}`);
    }
  }, [isAvailable, refreshLatestSession, repository, saveReading, source, sqliteReady, status]);

  return {
    status,
    isAvailable,
    sqliteReady,
    latestPressure,
    elapsedMs,
    readingCount,
    errorMessage,
    latestSession,
    start,
    stop,
  };
}
