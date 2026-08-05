export type PlaceType = "river" | "park" | "city" | "indoor" | "other";

export type SubjectiveRatingPhase = "before" | "after";

export interface BeforeRatingInput {
  placeName: string;
  placeType: PlaceType;
  comfort: number;
  fatigue: number;
  heat: number;
  noise: number;
  note: string;
}

export interface AfterRatingInput {
  comfort: number;
  calm: number;
  noise: number;
  nature: number;
  revisit: number;
  note: string;
}

export interface SubjectiveRating {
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

export interface SessionRatings {
  before: SubjectiveRating | null;
  after: SubjectiveRating | null;
}

export const PLACE_TYPES: readonly PlaceType[] = ["river", "park", "city", "indoor", "other"];

export function isRatingValue(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 10;
}
