import type { SQLiteDatabase } from "expo-sqlite";

const DATABASE_VERSION = 4;

async function columnExists(
  db: SQLiteDatabase,
  tableName: string,
  columnName: string
): Promise<boolean> {
  const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${tableName})`);
  return columns.some((column) => column.name === columnName);
}

async function addColumnIfMissing(
  db: SQLiteDatabase,
  tableName: string,
  columnName: string,
  columnDefinition: string
): Promise<void> {
  if (await columnExists(db, tableName, columnName)) {
    return;
  }

  await db.execAsync(`ALTER TABLE ${tableName} ADD COLUMN ${columnDefinition}`);
}

export async function migrateDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync("PRAGMA foreign_keys = ON");
  await db.execAsync("PRAGMA journal_mode = WAL");

  const versionRow = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  const currentVersion = versionRow?.user_version ?? 0;

  if (currentVersion === 0) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS measurement_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        started_at INTEGER NOT NULL,
        ended_at INTEGER,
        status TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        place_name TEXT,
        place_type TEXT,
        latitude REAL,
        longitude REAL,
        location_accuracy REAL,
        location_timestamp INTEGER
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
        FOREIGN KEY(session_id) REFERENCES measurement_sessions(id)
      );

      CREATE INDEX IF NOT EXISTS idx_measurement_sessions_started_at
        ON measurement_sessions(started_at);

      CREATE INDEX IF NOT EXISTS idx_sensor_readings_session_id
        ON sensor_readings(session_id);

      CREATE INDEX IF NOT EXISTS idx_sensor_readings_session_timestamp
        ON sensor_readings(session_id, timestamp);
    `);
  }

  await addColumnIfMissing(db, "measurement_sessions", "place_name", "place_name TEXT");
  await addColumnIfMissing(db, "measurement_sessions", "place_type", "place_type TEXT");
  await addColumnIfMissing(db, "measurement_sessions", "latitude", "latitude REAL");
  await addColumnIfMissing(db, "measurement_sessions", "longitude", "longitude REAL");
  await addColumnIfMissing(
    db,
    "measurement_sessions",
    "location_accuracy",
    "location_accuracy REAL"
  );
  await addColumnIfMissing(
    db,
    "measurement_sessions",
    "location_timestamp",
    "location_timestamp INTEGER"
  );

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS subjective_ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      phase TEXT NOT NULL CHECK(phase IN ('before', 'after')),
      comfort INTEGER,
      fatigue INTEGER,
      heat INTEGER,
      noise INTEGER,
      calm INTEGER,
      nature INTEGER,
      revisit INTEGER,
      note TEXT,
      created_at INTEGER NOT NULL,
      FOREIGN KEY(session_id) REFERENCES measurement_sessions(id),
      UNIQUE(session_id, phase)
    );

    CREATE INDEX IF NOT EXISTS idx_subjective_ratings_session_id
      ON subjective_ratings(session_id);

    CREATE INDEX IF NOT EXISTS idx_subjective_ratings_phase
      ON subjective_ratings(phase);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_subjective_ratings_session_phase
      ON subjective_ratings(session_id, phase);
  `);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS recording_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      uri TEXT NOT NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT,
      file_extension TEXT NOT NULL,
      duration_ms INTEGER,
      file_size INTEGER,
      created_at INTEGER NOT NULL,
      FOREIGN KEY(session_id) REFERENCES measurement_sessions(id),
      UNIQUE(session_id)
    );

    CREATE INDEX IF NOT EXISTS idx_recording_files_session_id
      ON recording_files(session_id);

    CREATE INDEX IF NOT EXISTS idx_recording_files_created_at
      ON recording_files(created_at);
  `);

  if (currentVersion < DATABASE_VERSION) {
    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
  }
}
