import type { SQLiteDatabase } from "expo-sqlite";

import { getDatabase } from "@/src/database/database";
import type {
  AfterRatingInput,
  BeforeRatingInput,
  SessionRatings,
  SubjectiveRating,
  SubjectiveRatingPhase,
} from "@/src/types/subjective-rating";

interface SubjectiveRatingRow {
  id: number;
  sessionId: number;
  phase: SubjectiveRatingPhase;
  comfort: number | null;
  fatigue: number | null;
  heat: number | null;
  noise: number | null;
  calm: number | null;
  nature: number | null;
  revisit: number | null;
  note: string | null;
  createdAt: number;
}

function mapRating(row: SubjectiveRatingRow): SubjectiveRating {
  return {
    id: row.id,
    sessionId: row.sessionId,
    phase: row.phase,
    comfort: row.comfort,
    fatigue: row.fatigue,
    heat: row.heat,
    noise: row.noise,
    calm: row.calm,
    nature: row.nature,
    revisit: row.revisit,
    note: row.note,
    createdAt: row.createdAt,
  };
}

export class SubjectiveRatingRepository {
  private readonly dbProvider: () => Promise<SQLiteDatabase>;

  constructor(dbProvider: () => Promise<SQLiteDatabase> = getDatabase) {
    this.dbProvider = dbProvider;
  }

  async saveBeforeRating(sessionId: number, input: BeforeRatingInput): Promise<void> {
    const db = await this.dbProvider();
    const now = Date.now();

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        "UPDATE measurement_sessions SET place_name = ?, place_type = ? WHERE id = ?",
        input.placeName.trim(),
        input.placeType,
        sessionId
      );

      await db.runAsync(
        `INSERT INTO subjective_ratings (
          session_id,
          phase,
          comfort,
          fatigue,
          heat,
          noise,
          calm,
          nature,
          revisit,
          note,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(session_id, phase) DO UPDATE SET
          comfort = excluded.comfort,
          fatigue = excluded.fatigue,
          heat = excluded.heat,
          noise = excluded.noise,
          note = excluded.note,
          created_at = excluded.created_at`,
        sessionId,
        "before",
        input.comfort,
        input.fatigue,
        input.heat,
        input.noise,
        null,
        null,
        null,
        input.note.trim() || null,
        now
      );
    });
  }

  async saveAfterRating(sessionId: number, input: AfterRatingInput): Promise<void> {
    const db = await this.dbProvider();

    await db.runAsync(
      `INSERT INTO subjective_ratings (
        session_id,
        phase,
        comfort,
        fatigue,
        heat,
        noise,
        calm,
        nature,
        revisit,
        note,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(session_id, phase) DO UPDATE SET
        comfort = excluded.comfort,
        noise = excluded.noise,
        calm = excluded.calm,
        nature = excluded.nature,
        revisit = excluded.revisit,
        note = excluded.note,
        created_at = excluded.created_at`,
      sessionId,
      "after",
      input.comfort,
      null,
      null,
      input.noise,
      input.calm,
      input.nature,
      input.revisit,
      input.note.trim() || null,
      Date.now()
    );
  }

  async getRatingsForSession(sessionId: number): Promise<SessionRatings> {
    const db = await this.dbProvider();
    const rows = await db.getAllAsync<SubjectiveRatingRow>(
      `SELECT
        id,
        session_id AS sessionId,
        phase,
        comfort,
        fatigue,
        heat,
        noise,
        calm,
        nature,
        revisit,
        note,
        created_at AS createdAt
      FROM subjective_ratings
      WHERE session_id = ?
      ORDER BY created_at ASC`,
      sessionId
    );

    return rows.reduce<SessionRatings>(
      (ratings, row) => ({
        ...ratings,
        [row.phase]: mapRating(row),
      }),
      { before: null, after: null }
    );
  }
}
