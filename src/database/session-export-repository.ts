import type { SQLiteDatabase } from "expo-sqlite";

import { getDatabase } from "@/src/database/database";
import type { SensorReading } from "@/src/sensors/types";

interface SensorReadingRow {
  timestamp: number;
  elapsedMs: number;
  sensorType: string;
  value: number;
  unit: string;
  sourceType: SensorReading["sourceType"];
  sourceId: string;
  quality: number | null;
  metadataJson: string | null;
}

function parseMetadata(value: string | null): Record<string, unknown> | undefined {
  if (!value) {
    return undefined;
  }

  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

function mapReading(row: SensorReadingRow): SensorReading {
  return {
    timestamp: row.timestamp,
    elapsedMs: row.elapsedMs,
    sensorType: row.sensorType,
    value: row.value,
    unit: row.unit,
    sourceType: row.sourceType,
    sourceId: row.sourceId,
    quality: row.quality ?? undefined,
    metadata: parseMetadata(row.metadataJson),
  };
}

export class SessionExportRepository {
  private readonly dbProvider: () => Promise<SQLiteDatabase>;

  constructor(dbProvider: () => Promise<SQLiteDatabase> = getDatabase) {
    this.dbProvider = dbProvider;
  }

  async getReadingsForSession(sessionId: number): Promise<SensorReading[]> {
    const db = await this.dbProvider();
    const rows = await db.getAllAsync<SensorReadingRow>(
      `SELECT
        timestamp,
        elapsed_ms AS elapsedMs,
        sensor_type AS sensorType,
        value,
        unit,
        source_type AS sourceType,
        source_id AS sourceId,
        quality,
        metadata_json AS metadataJson
      FROM sensor_readings
      WHERE session_id = ?
      ORDER BY timestamp ASC, id ASC`,
      sessionId
    );

    return rows.map(mapReading);
  }
}
