import type { LatestSessionSummary } from "@/src/database/measurement-repository";
import type { SensorReading } from "@/src/sensors/types";
import type { PlaceType, SubjectiveRating } from "@/src/types/subjective-rating";

const AI_READING_LIMIT = 120;

export interface SessionExportBundle {
  aiText: string;
  json: string;
  csv: string;
}

interface PressureSummary {
  count: number;
  start: number | null;
  end: number | null;
  minimum: number | null;
  maximum: number | null;
  average: number | null;
  change: number | null;
  unit: string;
}

function placeTypeLabel(placeType: PlaceType | null): string {
  switch (placeType) {
    case "river":
      return "川辺";
    case "park":
      return "公園";
    case "city":
      return "都市";
    case "indoor":
      return "屋内";
    case "other":
      return "その他";
    default:
      return "未設定";
  }
}

function formatDate(timestamp: number | null): string {
  return timestamp === null ? "未記録" : new Date(timestamp).toLocaleString("ja-JP");
}

function formatDuration(durationMs: number | null): string {
  if (durationMs === null) {
    return "未記録";
  }

  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}分${seconds.toString().padStart(2, "0")}秒`;
}

function ratingValue(value: number | null): string {
  return value === null ? "--" : `${value}/10`;
}

function noteValue(value: string | null): string {
  const normalized = value?.trim();
  return normalized ? normalized : "なし";
}

function toPublicRating(rating: SubjectiveRating | null) {
  if (!rating) {
    return null;
  }

  return {
    phase: rating.phase,
    comfort: rating.comfort,
    fatigue: rating.fatigue,
    heat: rating.heat,
    noise: rating.noise,
    calm: rating.calm,
    nature: rating.nature,
    revisit: rating.revisit,
    note: rating.note,
    recordedAt: rating.createdAt,
  };
}

function summarizePressure(readings: SensorReading[]): PressureSummary {
  const pressureReadings = readings.filter(
    (reading) => reading.sensorType === "barometer" && Number.isFinite(reading.value)
  );

  if (pressureReadings.length === 0) {
    return {
      count: 0,
      start: null,
      end: null,
      minimum: null,
      maximum: null,
      average: null,
      change: null,
      unit: "hPa",
    };
  }

  const values = pressureReadings.map((reading) => reading.value);
  const start = values[0];
  const end = values[values.length - 1];
  const aggregate = values.reduce(
    (result, value) => ({
      minimum: Math.min(result.minimum, value),
      maximum: Math.max(result.maximum, value),
      total: result.total + value,
    }),
    { minimum: values[0], maximum: values[0], total: 0 }
  );

  return {
    count: values.length,
    start,
    end,
    minimum: aggregate.minimum,
    maximum: aggregate.maximum,
    average: aggregate.total / values.length,
    change: end - start,
    unit: pressureReadings[0].unit || "hPa",
  };
}

function formatPressure(value: number | null, unit: string): string {
  return value === null ? "--" : `${value.toFixed(2)} ${unit}`;
}

function formatChange(value: number | null, unit: string): string {
  if (value === null) {
    return "--";
  }

  return `${value >= 0 ? "+" : ""}${value.toFixed(2)} ${unit}`;
}

function ratingLines(label: string, rating: SubjectiveRating | null): string[] {
  if (!rating) {
    return [`${label}：未記録`];
  }

  if (rating.phase === "before") {
    return [
      `${label}：`,
      `- 居心地 ${ratingValue(rating.comfort)}`,
      `- 疲労 ${ratingValue(rating.fatigue)}`,
      `- 暑さ ${ratingValue(rating.heat)}`,
      `- 騒音 ${ratingValue(rating.noise)}`,
      `- メモ ${noteValue(rating.note)}`,
    ];
  }

  return [
    `${label}：`,
    `- 居心地 ${ratingValue(rating.comfort)}`,
    `- 落ち着き ${ratingValue(rating.calm)}`,
    `- 騒音 ${ratingValue(rating.noise)}`,
    `- 自然感 ${ratingValue(rating.nature)}`,
    `- また来たい ${ratingValue(rating.revisit)}`,
    `- メモ ${noteValue(rating.note)}`,
  ];
}

function sampleReadings(readings: SensorReading[]): SensorReading[] {
  if (readings.length <= AI_READING_LIMIT) {
    return readings;
  }

  const step = Math.ceil(readings.length / AI_READING_LIMIT);
  const sampled = readings.filter((_, index) => index % step === 0);
  const last = readings[readings.length - 1];

  if (sampled[sampled.length - 1] !== last) {
    sampled.push(last);
  }

  return sampled;
}

function csvEscape(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function buildCsv(readings: SensorReading[]): string {
  const header = [
    "timestamp",
    "datetime",
    "elapsed_ms",
    "sensor_type",
    "value",
    "unit",
    "source_type",
    "source_id",
    "quality",
    "metadata_json",
  ];

  const rows = readings.map((reading) =>
    [
      reading.timestamp,
      new Date(reading.timestamp).toISOString(),
      reading.elapsedMs,
      reading.sensorType,
      reading.value,
      reading.unit,
      reading.sourceType,
      reading.sourceId,
      reading.quality ?? "",
      reading.metadata ? JSON.stringify(reading.metadata) : "",
    ]
      .map(csvEscape)
      .join(",")
  );

  return `\uFEFF${[header.map(csvEscape).join(","), ...rows].join("\n")}`;
}

export class SessionExportService {
  createBundle(session: LatestSessionSummary, readings: SensorReading[]): SessionExportBundle {
    const pressure = summarizePressure(readings);
    const endedAt = session.endedAt;
    const durationMs = endedAt === null ? null : Math.max(0, endedAt - session.startedAt);
    const sampledReadings = sampleReadings(readings);

    const payload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      place: {
        name: session.placeName,
        type: session.placeType,
        location: session.location,
      },
      measurement: {
        startedAt: session.startedAt,
        endedAt,
        durationMs,
        status: session.status,
        readingCount: readings.length,
      },
      pressureSummary: pressure,
      ratings: {
        before: toPublicRating(session.ratings.before),
        after: toPublicRating(session.ratings.after),
      },
      recording: session.recording
        ? {
            available: true,
            fileName: session.recording.fileName,
            mimeType: session.recording.mimeType,
            fileExtension: session.recording.fileExtension,
            durationMs: session.recording.durationMs,
            fileSize: session.recording.fileSize,
          }
        : { available: false },
      readings,
    };

    const location = session.location
      ? `${session.location.latitude.toFixed(6)}, ${session.location.longitude.toFixed(6)}（精度 ${
          session.location.accuracy === null ? "不明" : `${session.location.accuracy.toFixed(1)} m`
        }）`
      : "未取得";

    const sampledLines = sampledReadings.map(
      (reading) =>
        `- ${Math.round(reading.elapsedMs / 1000)}秒: ${reading.sensorType} ${reading.value.toFixed(2)} ${reading.unit}`
    );

    const aiText = [
      "以下はスマートフォンで端末内に記録した場所の観測データです。医学的診断ではなく、場所・環境・体感の傾向を分析してください。断定せず、考えられる関係、追加で測るとよい項目、データ上の限界を分けて説明してください。",
      "",
      `場所：${session.placeName ?? "未設定"}`,
      `場所タイプ：${placeTypeLabel(session.placeType)}`,
      `位置：${location}`,
      `開始：${formatDate(session.startedAt)}`,
      `終了：${formatDate(endedAt)}`,
      `測定時間：${formatDuration(durationMs)}`,
      "",
      "気圧：",
      `- 件数 ${pressure.count}`,
      `- 開始 ${formatPressure(pressure.start, pressure.unit)}`,
      `- 終了 ${formatPressure(pressure.end, pressure.unit)}`,
      `- 最低 ${formatPressure(pressure.minimum, pressure.unit)}`,
      `- 最高 ${formatPressure(pressure.maximum, pressure.unit)}`,
      `- 平均 ${formatPressure(pressure.average, pressure.unit)}`,
      `- 変化 ${formatChange(pressure.change, pressure.unit)}`,
      "",
      ...ratingLines("測定前", session.ratings.before),
      "",
      ...ratingLines("測定後", session.ratings.after),
      "",
      `環境音：${session.recording ? `${formatDuration(session.recording.durationMs)}の録音あり` : "録音なし"}`,
      "",
      `時系列データ（全${readings.length}件から最大${AI_READING_LIMIT}点を抽出）：`,
      ...(sampledLines.length > 0 ? sampledLines : ["- データなし"]),
    ].join("\n");

    return {
      aiText,
      json: JSON.stringify(payload, null, 2),
      csv: buildCsv(readings),
    };
  }
}
