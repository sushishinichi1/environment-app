import * as SQLite from "expo-sqlite";

import type { SensorReading } from "@/src/sensors/types";

const DATABASE_NAME = "environment-observation.db";
const DATABASE_VERSION = 1;

type MeasurementStatus = "running" | "stopped" | "error";

export class MeasurementDatabase {
  private db: SQLite.SQLiteDatabase | null = null;

  async initialize(): Promise<void> {
    const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS measurement_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        started_at INTEGER NOT NULL,
        ended_at INTEGER,
        status TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sensor_readings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER NOT NULL,
        timestamp INTEGER NOT NULL,
        elapsed_ms INTEGER NOT NULL,
        sensor_type TEXT NOT NULL,
        value REAL NOT NULL,
        unit TEXT NOT NULL,
        source_type TEXT NOT NULL,
        source_id TEXT NOT NULL,
        quality REAL,
        metadata_json TEXT,
        FOREIGN KEY (session_id) REFERENCES measurement_sessions (id)
          ON DELETE CASCADE
      );
    `);
    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
    this.db = db;
  }

  async createSession(startedAt: number): Promise<number> {
    const result = await this.requireDb().runAsync(
      "INSERT INTO measurement_sessions (started_at, ended_at, status, created_at) VALUES (?, ?, ?, ?)",
      startedAt,
      null,
      "running",
      Date.now()
    );
    return result.lastInsertRowId;
  }

  async insertReading(sessionId: number, reading: SensorReading): Promise<void> {
    await this.requireDb().runAsync(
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

  async finishSession(sessionId: number, endedAt: number, status: MeasurementStatus): Promise<void> {
    await this.requireDb().runAsync(
      "UPDATE measurement_sessions SET ended_at = ?, status = ? WHERE id = ?",
      endedAt,
      status,
      sessionId
    );
  }

  private requireDb(): SQLite.SQLiteDatabase {
    if (!this.db) {
      throw new Error("SQLiteが初期化されていません。");
    }
    return this.db;
  }
}
