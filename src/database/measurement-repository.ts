import type { SQLiteDatabase } from "expo-sqlite";

import { getDatabase } from "@/src/database/database";
import type { SensorReading } from "@/src/sensors/types";

export type MeasurementSessionStatus = "running" | "stopped" | "error";

export interface LatestSessionSummary {
  sessionId: number;
  readingCount: number;
  startedAt: number;
  endedAt: number | null;
  status: MeasurementSessionStatus;
}

interface LatestSessionRow {
  sessionId: number;
  readingCount: number;
  startedAt: number;
  endedAt: number | null;
  status: MeasurementSessionStatus;
}

export class MeasurementRepository {
  private readonly dbProvider: () => Promise<SQLiteDatabase>;

  constructor(dbProvider: () => Promise<SQLiteDatabase> = getDatabase) {
    this.dbProvider = dbProvider;
  }

  async initialize(): Promise<void> {
    await this.dbProvider();
  }

  async createSession(startedAt: number): Promise<number> {
    const db = await this.dbProvider();
    const result = await db.runAsync(
      "INSERT INTO measurement_sessions (started_at, ended_at, status, created_at) VALUES (?, ?, ?, ?)",
      startedAt,
      null,
      "running",
      Date.now()
    );

    return result.lastInsertRowId;
  }

  async insertReading(sessionId: number, reading: SensorReading): Promise<void> {
    const db = await this.dbProvider();
    await db.runAsync(
      `INSERT INTO sensor_readings (
        session_id,
        timestamp,
        elapsed_ms,
        sensor_type,
        value,
        unit,
        source_type,
        source_id,
        quality,
        metadata_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      sessionId,
      reading.timestamp,
      reading.elapsedMs,
      reading.sensorType,
      reading.value,
      reading.unit,
      reading.sourceType,
      reading.sourceId,
      reading.quality ?? null,
      reading.metadata ? JSON.stringify(reading.metadata) : null
    );
  }

  async finishSession(
    sessionId: number,
    endedAt: number,
    status: MeasurementSessionStatus
  ): Promise<LatestSessionSummary | null> {
    const db = await this.dbProvider();

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        "UPDATE measurement_sessions SET ended_at = ?, status = ? WHERE id = ?",
        endedAt,
        status,
        sessionId
      );
    });

    return this.getLatestSessionSummary();
  }

  async getLatestSessionSummary(): Promise<LatestSessionSummary | null> {
    const db = await this.dbProvider();
    const row = await db.getFirstAsync<LatestSessionRow>(
      `SELECT
        measurement_sessions.id AS sessionId,
        measurement_sessions.started_at AS startedAt,
        measurement_sessions.ended_at AS endedAt,
        measurement_sessions.status AS status,
        COUNT(sensor_readings.id) AS readingCount
      FROM measurement_sessions
      LEFT JOIN sensor_readings
        ON sensor_readings.session_id = measurement_sessions.id
      GROUP BY measurement_sessions.id
      ORDER BY measurement_sessions.started_at DESC, measurement_sessions.id DESC
      LIMIT 1`
    );

    if (!row) {
      return null;
    }

    return {
      sessionId: row.sessionId,
      readingCount: row.readingCount,
      startedAt: row.startedAt,
      endedAt: row.endedAt,
      status: row.status,
    };
  }
}
