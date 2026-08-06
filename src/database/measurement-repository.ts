import type { SQLiteDatabase } from "expo-sqlite";

import { getDatabase } from "@/src/database/database";
import { RecordingFileRepository } from "@/src/database/recording-file-repository";
import { SubjectiveRatingRepository } from "@/src/database/subjective-rating-repository";
import type { SensorReading } from "@/src/sensors/types";
import type { RecordingFile } from "@/src/types/recording";
import type { PlaceType, SessionRatings } from "@/src/types/subjective-rating";

export type MeasurementSessionStatus = "running" | "stopped" | "error";

export interface LatestSessionSummary {
  sessionId: number;
  readingCount: number;
  startedAt: number;
  endedAt: number | null;
  status: MeasurementSessionStatus;
  location: SessionLocation | null;
  placeName: string | null;
  placeType: PlaceType | null;
  ratings: SessionRatings;
  recording: RecordingFile | null;
}

interface LatestSessionRow {
  sessionId: number;
  readingCount: number;
  startedAt: number;
  endedAt: number | null;
  status: MeasurementSessionStatus;
  placeName: string | null;
  placeType: PlaceType | null;
  latitude: number | null;
  longitude: number | null;
  locationAccuracy: number | null;
  locationTimestamp: number | null;
}

export interface SessionLocation {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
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

  async updateSessionLocation(sessionId: number, location: SessionLocation): Promise<void> {
    const db = await this.dbProvider();
    await db.runAsync(
      `UPDATE measurement_sessions
      SET latitude = ?, longitude = ?, location_accuracy = ?, location_timestamp = ?
      WHERE id = ?`,
      location.latitude,
      location.longitude,
      location.accuracy,
      location.timestamp,
      sessionId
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
        measurement_sessions.place_name AS placeName,
        measurement_sessions.place_type AS placeType,
        measurement_sessions.latitude AS latitude,
        measurement_sessions.longitude AS longitude,
        measurement_sessions.location_accuracy AS locationAccuracy,
        measurement_sessions.location_timestamp AS locationTimestamp,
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

    const [ratings, recording] = await Promise.all([
      this.getRatingsForSession(row.sessionId),
      new RecordingFileRepository(this.dbProvider).getRecordingForSession(row.sessionId),
    ]);

    return {
      sessionId: row.sessionId,
      readingCount: row.readingCount,
      startedAt: row.startedAt,
      endedAt: row.endedAt,
      status: row.status,
      placeName: row.placeName,
      placeType: row.placeType,
      recording,
      location:
        row.latitude !== null && row.longitude !== null && row.locationTimestamp !== null
          ? {
              latitude: row.latitude,
              longitude: row.longitude,
              accuracy: row.locationAccuracy,
              timestamp: row.locationTimestamp,
            }
          : null,
      ratings,
    };
  }

  async getRatingsForSession(sessionId: number): Promise<SessionRatings> {
    return new SubjectiveRatingRepository(this.dbProvider).getRatingsForSession(sessionId);
  }
}
