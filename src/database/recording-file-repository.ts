import type { SQLiteDatabase } from "expo-sqlite";

import { getDatabase } from "@/src/database/database";
import type { RecordingFile, RecordingFileInput } from "@/src/types/recording";

interface RecordingFileRow {
  id: number;
  sessionId: number;
  uri: string;
  fileName: string;
  mimeType: string | null;
  fileExtension: string;
  durationMs: number | null;
  fileSize: number | null;
  createdAt: number;
}

function mapRecordingFile(row: RecordingFileRow): RecordingFile {
  return {
    id: row.id,
    sessionId: row.sessionId,
    uri: row.uri,
    fileName: row.fileName,
    mimeType: row.mimeType,
    fileExtension: row.fileExtension,
    durationMs: row.durationMs,
    fileSize: row.fileSize,
    createdAt: row.createdAt,
  };
}

export class RecordingFileRepository {
  private readonly dbProvider: () => Promise<SQLiteDatabase>;

  constructor(dbProvider: () => Promise<SQLiteDatabase> = getDatabase) {
    this.dbProvider = dbProvider;
  }

  async saveRecordingFile(input: RecordingFileInput): Promise<RecordingFile> {
    const db = await this.dbProvider();

    await db.runAsync(
      `INSERT INTO recording_files (
        session_id,
        uri,
        file_name,
        mime_type,
        file_extension,
        duration_ms,
        file_size,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(session_id) DO UPDATE SET
        uri = excluded.uri,
        file_name = excluded.file_name,
        mime_type = excluded.mime_type,
        file_extension = excluded.file_extension,
        duration_ms = excluded.duration_ms,
        file_size = excluded.file_size,
        created_at = excluded.created_at`,
      input.sessionId,
      input.uri,
      input.fileName,
      input.mimeType,
      input.fileExtension,
      input.durationMs,
      input.fileSize,
      input.createdAt
    );

    const recording = await this.getRecordingForSession(input.sessionId);
    if (!recording) {
      throw new Error("録音メタデータの保存結果を取得できませんでした。");
    }

    return recording;
  }

  async getRecordingForSession(sessionId: number): Promise<RecordingFile | null> {
    const db = await this.dbProvider();
    const row = await db.getFirstAsync<RecordingFileRow>(
      `SELECT
        id,
        session_id AS sessionId,
        uri,
        file_name AS fileName,
        mime_type AS mimeType,
        file_extension AS fileExtension,
        duration_ms AS durationMs,
        file_size AS fileSize,
        created_at AS createdAt
      FROM recording_files
      WHERE session_id = ?
      LIMIT 1`,
      sessionId
    );

    return row ? mapRecordingFile(row) : null;
  }

  async getLatestRecording(): Promise<RecordingFile | null> {
    const db = await this.dbProvider();
    const row = await db.getFirstAsync<RecordingFileRow>(
      `SELECT
        recording_files.id AS id,
        recording_files.session_id AS sessionId,
        recording_files.uri AS uri,
        recording_files.file_name AS fileName,
        recording_files.mime_type AS mimeType,
        recording_files.file_extension AS fileExtension,
        recording_files.duration_ms AS durationMs,
        recording_files.file_size AS fileSize,
        recording_files.created_at AS createdAt
      FROM recording_files
      INNER JOIN measurement_sessions
        ON measurement_sessions.id = recording_files.session_id
      ORDER BY measurement_sessions.started_at DESC, measurement_sessions.id DESC
      LIMIT 1`
    );

    return row ? mapRecordingFile(row) : null;
  }

  async deleteRecordingFileMetadata(sessionId: number): Promise<void> {
    const db = await this.dbProvider();
    await db.runAsync("DELETE FROM recording_files WHERE session_id = ?", sessionId);
  }
}
