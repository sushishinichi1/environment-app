import { Directory, File, Paths } from "expo-file-system";

import type { PersistedRecordingFile } from "@/src/types/recording";

const RECORDINGS_DIRECTORY = "recordings";
const RECORDING_EXTENSION = ".m4a";
const RECORDING_MIME_TYPE = "audio/mp4";

function sanitizeTimestamp(timestamp: number): number {
  return Number.isFinite(timestamp) ? Math.trunc(timestamp) : Date.now();
}

export class AudioFileService {
  persistRecording(
    temporaryUri: string,
    sessionId: number,
    timestamp: number
  ): PersistedRecordingFile {
    const sourceFile = new File(temporaryUri);
    if (!sourceFile.exists) {
      throw new Error(
        `\u9332\u97f3\u5143\u30d5\u30a1\u30a4\u30eb\u304c\u898b\u3064\u304b\u308a\u307e\u305b\u3093: ${temporaryUri}`
      );
    }

    const recordingsDirectory = new Directory(Paths.document, RECORDINGS_DIRECTORY);
    recordingsDirectory.create({ idempotent: true, intermediates: true });

    const sessionDirectory = new Directory(recordingsDirectory, `session-${sessionId}`);
    sessionDirectory.create({ idempotent: true, intermediates: true });

    const safeTimestamp = sanitizeTimestamp(timestamp);
    const fileName = `environment-${sessionId}-${safeTimestamp}${RECORDING_EXTENSION}`;
    const destinationFile = new File(sessionDirectory, fileName);

    if (destinationFile.exists) {
      throw new Error(
        `\u9332\u97f3\u4fdd\u5b58\u5148\u30d5\u30a1\u30a4\u30eb\u304c\u65e2\u306b\u5b58\u5728\u3057\u307e\u3059: ${destinationFile.uri}`
      );
    }

    try {
      sourceFile.move(destinationFile);
    } catch {
      throw new Error(
        `\u9332\u97f3\u30d5\u30a1\u30a4\u30eb\u306e\u79fb\u52d5\u306b\u5931\u6557\u3057\u307e\u3057\u305f: ${temporaryUri} -> ${destinationFile.uri}`
      );
    }

    if (!destinationFile.exists) {
      throw new Error(
        `\u9332\u97f3\u79fb\u52d5\u5f8c\u306e\u30d5\u30a1\u30a4\u30eb\u3092\u78ba\u8a8d\u3067\u304d\u307e\u305b\u3093: ${destinationFile.uri}`
      );
    }

    return {
      uri: destinationFile.uri,
      fileName,
      mimeType: destinationFile.type || RECORDING_MIME_TYPE,
      fileExtension: RECORDING_EXTENSION,
      fileSize: destinationFile.size,
    };
  }
}
