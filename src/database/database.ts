import * as SQLite from "expo-sqlite";

import { migrateDatabase } from "@/src/database/migrations";

export const DATABASE_NAME = "environment-observation.db";

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync(DATABASE_NAME).then(async (db) => {
      await migrateDatabase(db);
      return db;
    });
  }

  return databasePromise;
}

export function resetDatabaseConnectionForTest(): void {
  databasePromise = null;
}
