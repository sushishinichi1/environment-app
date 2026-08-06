export type RecordingStatus =
  | "idle"
  | "checking-permission"
  | "preparing"
  | "recording"
  | "stopping"
  | "saved"
  | "permission-denied"
  | "failed";

export type MicrophonePermissionStatus = "unknown" | "granted" | "denied";

export interface RecordingFile {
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

export interface RecordingFileInput {
  sessionId: number;
  uri: string;
  fileName: string;
  mimeType: string | null;
  fileExtension: string;
  durationMs: number | null;
  fileSize: number | null;
  createdAt: number;
}

export interface PersistedRecordingFile {
  uri: string;
  fileName: string;
  mimeType: string | null;
  fileExtension: string;
  fileSize: number | null;
}
