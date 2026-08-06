import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

interface ExportedLocation {
  latitude?: number;
  longitude?: number;
  accuracy?: number | null;
  timestamp?: number;
}

interface ExportedRating {
  phase?: "before" | "after";
  comfort?: number | null;
  fatigue?: number | null;
  heat?: number | null;
  noise?: number | null;
  calm?: number | null;
  nature?: number | null;
  revisit?: number | null;
  note?: string | null;
  recordedAt?: number;
}

interface ExportedReading {
  timestamp?: number;
  elapsedMs?: number;
  sensorType?: string;
  value?: number;
  unit?: string;
}

interface ExportedSession {
  schemaVersion?: number;
  exportedAt?: string;
  place?: {
    name?: string | null;
    type?: string | null;
    location?: ExportedLocation | null;
  };
  measurement?: {
    startedAt?: number;
    endedAt?: number | null;
    durationMs?: number | null;
    status?: string;
    readingCount?: number;
  };
  pressureSummary?: {
    count?: number;
    start?: number | null;
    end?: number | null;
    minimum?: number | null;
    maximum?: number | null;
    average?: number | null;
    change?: number | null;
    unit?: string;
  };
  ratings?: {
    before?: ExportedRating | null;
    after?: ExportedRating | null;
  };
  recording?: {
    available?: boolean;
    fileName?: string;
    mimeType?: string | null;
    fileExtension?: string;
    durationMs?: number | null;
    fileSize?: number | null;
  };
  readings?: ExportedReading[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSessionJson(value: string): ExportedSession {
  const parsed: unknown = JSON.parse(value);

  if (!isObject(parsed) || !isObject(parsed.place) || !isObject(parsed.measurement)) {
    throw new Error("環境観測アプリから書き出したJSON形式ではありません。");
  }

  return parsed as ExportedSession;
}

function formatPlaceType(value: string | null | undefined): string {
  switch (value) {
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

function formatDate(value: number | null | undefined): string {
  return typeof value === "number" ? new Date(value).toLocaleString("ja-JP") : "--";
}

function formatDuration(value: number | null | undefined): string {
  if (typeof value !== "number") {
    return "--";
  }

  const totalSeconds = Math.max(0, Math.floor(value / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}分${seconds.toString().padStart(2, "0")}秒`;
}

function formatNumber(value: number | null | undefined, digits = 2): string {
  return typeof value === "number" && Number.isFinite(value) ? value.toFixed(digits) : "--";
}

function formatPressure(
  value: number | null | undefined,
  unit: string | undefined
): string {
  return `${formatNumber(value)} ${unit ?? "hPa"}`;
}

function formatRating(value: number | null | undefined): string {
  return typeof value === "number" ? `${value} / 10` : "--";
}

function formatFileSize(value: number | null | undefined): string {
  if (typeof value !== "number") {
    return "--";
  }

  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(1)} KB`;
  }

  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export function MeasurementScreen() {
  const [rawJson, setRawJson] = useState("");
  const [session, setSession] = useState<ExportedSession | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const readings = session?.readings ?? [];
  const pressure = session?.pressureSummary;
  const location = session?.place?.location;

  const loadJson = (value: string): void => {
    try {
      const parsed = parseSessionJson(value);
      setSession(parsed);
      setRawJson(value);
      setErrorMessage(null);
    } catch (error) {
      setSession(null);
      setErrorMessage(
        error instanceof Error ? error.message : "JSONを読み込めませんでした。"
      );
    }
  };

  const handleSelectFile = (): void => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        return;
      }

      const reader = new FileReader();
      reader.onload = () => loadJson(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () => setErrorMessage("JSONファイルを読み込めませんでした。");
      reader.readAsText(file);
    };
    input.click();
  };

  const clearSession = (): void => {
    setSession(null);
    setRawJson("");
    setErrorMessage(null);
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>ENVIRONMENT FIELD RECORD</Text>
        <Text style={styles.title}>場所の記録を見る</Text>
        <Text style={styles.lead}>
          iPhone版で測定した場所・気圧・体感・環境音の情報を、ブラウザで確認できます。
          ファイルはこのブラウザ内だけで読み込み、サーバーへ自動送信しません。
        </Text>
      </View>

      <View style={styles.importPanel}>
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>観測JSONを読み込む</Text>
          <Text style={styles.sectionDescription}>
            iPhone版の「JSON共有」で保存したファイルを選ぶか、中身を貼り付けてください。
          </Text>
        </View>

        <View style={styles.actionRow}>
          <Pressable accessibilityRole="button" onPress={handleSelectFile} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>JSONファイルを選ぶ</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={!rawJson.trim()}
            onPress={() => loadJson(rawJson)}
            style={[styles.secondaryButton, !rawJson.trim() && styles.disabledButton]}>
            <Text style={styles.secondaryButtonText}>貼り付け内容を表示</Text>
          </Pressable>
          {session ? (
            <Pressable accessibilityRole="button" onPress={clearSession} style={styles.clearButton}>
              <Text style={styles.clearButtonText}>クリア</Text>
            </Pressable>
          ) : null}
        </View>

        <TextInput
          multiline
          onChangeText={setRawJson}
          placeholder="ここにJSONを貼り付けることもできます"
          placeholderTextColor="#839087"
          style={styles.jsonInput}
          textAlignVertical="top"
          value={rawJson}
        />

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
      </View>

      {session ? (
        <>
          <View style={styles.summaryHeader}>
            <View style={styles.summaryTitleGroup}>
              <Text style={styles.summaryLabel}>読み込んだ場所</Text>
              <Text style={styles.summaryTitle}>{session.place?.name ?? "名称未設定"}</Text>
              <Text style={styles.summaryMeta}>
                {formatPlaceType(session.place?.type)} ・ {formatDate(session.measurement?.startedAt)}
              </Text>
            </View>
            <View style={styles.privacyBadge}>
              <Text style={styles.privacyBadgeText}>ブラウザ内で表示中</Text>
            </View>
          </View>

          <View style={styles.cardGrid}>
            <MetricCard label="測定時間" value={formatDuration(session.measurement?.durationMs)} />
            <MetricCard label="測定値" value={`${session.measurement?.readingCount ?? readings.length} 件`} />
            <MetricCard
              label="気圧変化"
              value={`${typeof pressure?.change === "number" && pressure.change >= 0 ? "+" : ""}${formatPressure(
                pressure?.change,
                pressure?.unit
              )}`}
            />
            <MetricCard
              label="環境音"
              value={session.recording?.available ? formatDuration(session.recording.durationMs) : "録音なし"}
            />
          </View>

          <View style={styles.twoColumnGrid}>
            <SectionCard title="場所・日時">
              <DataRow label="場所タイプ" value={formatPlaceType(session.place?.type)} />
              <DataRow label="開始" value={formatDate(session.measurement?.startedAt)} />
              <DataRow label="終了" value={formatDate(session.measurement?.endedAt)} />
              <DataRow
                label="緯度・経度"
                value={
                  location
                    ? `${formatNumber(location.latitude, 6)}, ${formatNumber(location.longitude, 6)}`
                    : "未取得"
                }
              />
              <DataRow
                label="位置精度"
                value={typeof location?.accuracy === "number" ? `${location.accuracy.toFixed(1)} m` : "--"}
              />
            </SectionCard>

            <SectionCard title="気圧の概要">
              <DataRow label="開始" value={formatPressure(pressure?.start, pressure?.unit)} />
              <DataRow label="終了" value={formatPressure(pressure?.end, pressure?.unit)} />
              <DataRow label="最低" value={formatPressure(pressure?.minimum, pressure?.unit)} />
              <DataRow label="最高" value={formatPressure(pressure?.maximum, pressure?.unit)} />
              <DataRow label="平均" value={formatPressure(pressure?.average, pressure?.unit)} />
            </SectionCard>
          </View>

          <View style={styles.twoColumnGrid}>
            <RatingCard title="測定前" rating={session.ratings?.before ?? null} />
            <RatingCard title="測定後" rating={session.ratings?.after ?? null} />
          </View>

          <SectionCard title="環境音ファイル">
            <DataRow
              label="録音"
              value={session.recording?.available ? "あり" : "なし"}
            />
            <DataRow label="録音時間" value={formatDuration(session.recording?.durationMs)} />
            <DataRow label="ファイル名" value={session.recording?.fileName ?? "--"} />
            <DataRow label="サイズ" value={formatFileSize(session.recording?.fileSize)} />
            <Text style={styles.noteText}>
              JSONには録音の説明だけが含まれます。音声本体はiPhone版の「録音共有」から別に渡してください。
            </Text>
          </SectionCard>

          <SectionCard title={`時系列データ（${readings.length}件）`}>
            {readings.length > 0 ? (
              readings.slice(0, 20).map((reading, index) => (
                <DataRow
                  key={`${reading.timestamp ?? index}-${index}`}
                  label={`${Math.round((reading.elapsedMs ?? 0) / 1000)}秒`}
                  value={`${formatNumber(reading.value)} ${reading.unit ?? ""}`.trim()}
                />
              ))
            ) : (
              <Text style={styles.emptyText}>時系列データはありません。</Text>
            )}
            {readings.length > 20 ? (
              <Text style={styles.noteText}>画面では先頭20件を表示しています。JSONには全件含まれています。</Text>
            ) : null}
          </SectionCard>
        </>
      ) : (
        <View style={styles.emptyPanel}>
          <Text style={styles.emptyTitle}>まだデータを読み込んでいません</Text>
          <Text style={styles.emptyText}>
            Web版は閲覧専用です。測定と録音はiPhone版で行い、書き出したJSONをここで開きます。
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

function SectionCard({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <View style={styles.sectionCard}>
      <Text style={styles.sectionCardTitle}>{title}</Text>
      {children}
    </View>
  );
}

function DataRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.dataRow}>
      <Text style={styles.dataLabel}>{label}</Text>
      <Text style={styles.dataValue}>{value}</Text>
    </View>
  );
}

function RatingCard({ title, rating }: { title: string; rating: ExportedRating | null }) {
  return (
    <SectionCard title={title}>
      {rating ? (
        <>
          <DataRow label="居心地" value={formatRating(rating.comfort)} />
          {rating.phase === "before" ? (
            <>
              <DataRow label="疲労" value={formatRating(rating.fatigue)} />
              <DataRow label="暑さ" value={formatRating(rating.heat)} />
              <DataRow label="騒音" value={formatRating(rating.noise)} />
            </>
          ) : (
            <>
              <DataRow label="落ち着き" value={formatRating(rating.calm)} />
              <DataRow label="騒音" value={formatRating(rating.noise)} />
              <DataRow label="自然感" value={formatRating(rating.nature)} />
              <DataRow label="また来たい" value={formatRating(rating.revisit)} />
            </>
          )}
          <Text style={styles.noteText}>メモ：{rating.note?.trim() || "なし"}</Text>
        </>
      ) : (
        <Text style={styles.emptyText}>評価は記録されていません。</Text>
      )}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  page: {
    alignSelf: "center",
    backgroundColor: "#f3f6f2",
    gap: 24,
    minHeight: "100%",
    paddingHorizontal: 24,
    paddingVertical: 48,
    width: "100%",
    maxWidth: 1080,
  },
  hero: {
    gap: 12,
    paddingVertical: 18,
  },
  eyebrow: {
    color: "#246b53",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.8,
  },
  title: {
    color: "#17221c",
    fontSize: 46,
    fontWeight: "800",
    letterSpacing: -1.2,
  },
  lead: {
    color: "#56665d",
    fontSize: 17,
    lineHeight: 29,
    maxWidth: 760,
  },
  importPanel: {
    backgroundColor: "#ffffff",
    borderColor: "#d8e1db",
    borderRadius: 16,
    borderWidth: 1,
    gap: 16,
    padding: 22,
  },
  sectionHeading: {
    gap: 6,
  },
  sectionTitle: {
    color: "#17221c",
    fontSize: 22,
    fontWeight: "800",
  },
  sectionDescription: {
    color: "#56665d",
    fontSize: 14,
    lineHeight: 22,
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  primaryButton: {
    backgroundColor: "#246b53",
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  secondaryButton: {
    backgroundColor: "#315f87",
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  secondaryButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  clearButton: {
    borderColor: "#b8c3bb",
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  clearButtonText: {
    color: "#39483f",
    fontSize: 14,
    fontWeight: "700",
  },
  disabledButton: {
    opacity: 0.45,
  },
  jsonInput: {
    backgroundColor: "#f7f9f6",
    borderColor: "#d8e1db",
    borderRadius: 10,
    borderWidth: 1,
    color: "#17221c",
    fontFamily: "monospace",
    fontSize: 12,
    lineHeight: 18,
    minHeight: 128,
    padding: 14,
  },
  errorText: {
    color: "#93443c",
    fontSize: 14,
    fontWeight: "700",
  },
  summaryHeader: {
    alignItems: "flex-start",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    justifyContent: "space-between",
  },
  summaryTitleGroup: {
    gap: 5,
  },
  summaryLabel: {
    color: "#637168",
    fontSize: 13,
    fontWeight: "700",
  },
  summaryTitle: {
    color: "#17221c",
    fontSize: 34,
    fontWeight: "800",
  },
  summaryMeta: {
    color: "#56665d",
    fontSize: 14,
  },
  privacyBadge: {
    backgroundColor: "#e4f1ea",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  privacyBadgeText: {
    color: "#246b53",
    fontSize: 12,
    fontWeight: "800",
  },
  cardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
  },
  metricCard: {
    backgroundColor: "#17221c",
    borderRadius: 14,
    gap: 8,
    minWidth: 190,
    padding: 18,
    flexGrow: 1,
  },
  metricLabel: {
    color: "#b8c9bf",
    fontSize: 12,
    fontWeight: "700",
  },
  metricValue: {
    color: "#ffffff",
    fontSize: 24,
    fontWeight: "800",
  },
  twoColumnGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },
  sectionCard: {
    backgroundColor: "#ffffff",
    borderColor: "#d8e1db",
    borderRadius: 14,
    borderWidth: 1,
    flexGrow: 1,
    minWidth: 300,
    overflow: "hidden",
  },
  sectionCardTitle: {
    color: "#17221c",
    fontSize: 18,
    fontWeight: "800",
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 10,
  },
  dataRow: {
    alignItems: "center",
    borderTopColor: "#edf1ed",
    borderTopWidth: 1,
    flexDirection: "row",
    gap: 20,
    justifyContent: "space-between",
    minHeight: 52,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  dataLabel: {
    color: "#66756c",
    fontSize: 13,
  },
  dataValue: {
    color: "#17221c",
    fontSize: 14,
    fontWeight: "800",
    textAlign: "right",
  },
  noteText: {
    color: "#637168",
    fontSize: 13,
    lineHeight: 20,
    padding: 18,
  },
  emptyPanel: {
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderColor: "#d8e1db",
    borderRadius: 14,
    borderStyle: "dashed",
    borderWidth: 1,
    gap: 8,
    padding: 48,
  },
  emptyTitle: {
    color: "#17221c",
    fontSize: 20,
    fontWeight: "800",
  },
  emptyText: {
    color: "#637168",
    fontSize: 14,
    lineHeight: 22,
    padding: 18,
    textAlign: "center",
  },
});
