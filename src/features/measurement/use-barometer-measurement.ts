import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { MeasurementDatabase } from "@/src/database/measurement-database";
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
  start: () => Promise<void>;
  stop: () => Promise<void>;
}

export function useBarometerMeasurement(): BarometerMeasurementState {
  const source = useMemo(() => new PhoneBarometerSource(), []);
  const database = useMemo(() => new MeasurementDatabase(), []);
  const [status, setStatus] = useState<MeasurementStatus>("initializing");
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [sqliteReady, setSqliteReady] = useState(false);
  const [latestPressure, setLatestPressure] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [readingCount, setReadingCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const sessionIdRef = useRef<number | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let mounted = true;

    async function initialize(): Promise<void> {
      try {
        const [available] = await Promise.all([
          source.isAvailable(),
          database.initialize(),
        ]);

        if (!mounted) {
          return;
        }

        setIsAvailable(available);
        setSqliteReady(true);
        setStatus(available ? "idle" : "unavailable");
        setErrorMessage(available ? null : "この端末では気圧計が利用できません。");
      } catch (error) {
        if (!mounted) {
          return;
        }

        setSqliteReady(false);
        setStatus("unavailable");
        setErrorMessage(`SQLiteの初期化に失敗しました: ${getErrorMessage(error)}`);
      }
    }

    initialize();

    return () => {
      mounted = false;
      void source.stop();
    };
  }, [database, source]);

  const stop = useCallback(async () => {
    if (status !== "running") {
      return;
    }

    setStatus("stopping");
    const sessionId = sessionIdRef.current;

    try {
      await source.stop();
      await saveQueueRef.current;

      if (sessionId !== null) {
        await database.finishSession(sessionId, Date.now(), "stopped");
      }

      sessionIdRef.current = null;
      startedAtRef.current = null;
      setStatus("idle");
    } catch (error) {
      setErrorMessage(`測定停止に失敗しました: ${getErrorMessage(error)}`);
      setStatus("idle");
    }
  }, [database, source, status]);

  const start = useCallback(async () => {
    if (status === "running" || status === "stopping") {
      return;
    }

    if (!sqliteReady) {
      setErrorMessage("SQLiteの準備が完了していません。");
      return;
    }

    if (isAvailable === false) {
      setErrorMessage("この端末では気圧計が利用できません。");
      return;
    }

    setErrorMessage(null);
    setLatestPressure(null);
    setElapsedMs(0);
    setReadingCount(0);

    const startedAt = Date.now();

    try {
      const sessionId = await database.createSession(startedAt);
      sessionIdRef.current = sessionId;
      startedAtRef.current = startedAt;

      await source.start(startedAt, (reading: SensorReading) => {
        setLatestPressure(reading.value);
        setElapsedMs(reading.elapsedMs);
        setReadingCount((count) => count + 1);

        saveQueueRef.current = saveQueueRef.current.catch(() => undefined).then(async () => {
          const currentSessionId = sessionIdRef.current;
          if (currentSessionId === null) {
            return;
          }
          await database.insertReading(currentSessionId, reading);
        });
        saveQueueRef.current.catch((error: unknown) => {
          setErrorMessage(`気圧データの保存に失敗しました: ${getErrorMessage(error)}`);
        });
      });

      setStatus("running");
    } catch (error) {
      await source.stop();
      if (sessionIdRef.current !== null) {
        await database.finishSession(sessionIdRef.current, Date.now(), "error");
      }
      sessionIdRef.current = null;
      startedAtRef.current = null;
      setStatus("idle");
      setErrorMessage(`測定開始に失敗しました: ${getErrorMessage(error)}`);
    }
  }, [database, isAvailable, source, sqliteReady, status]);

  return {
    status,
    isAvailable,
    sqliteReady,
    latestPressure,
    elapsedMs,
    readingCount,
    errorMessage,
    start,
    stop,
  };
}
