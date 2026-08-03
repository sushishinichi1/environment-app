export type SensorSourceType = "phone" | "bluetooth" | "wifi" | "usb";

export interface SensorReading {
  timestamp: number;
  elapsedMs: number;
  sensorType: string;
  value: number;
  unit: string;
  sourceType: SensorSourceType;
  sourceId: string;
  quality?: number;
  metadata?: Record<string, unknown>;
}

export interface SensorSource {
  readonly id: string;
  readonly type: SensorSourceType;
  readonly supportedSensors: string[];

  isAvailable(): Promise<boolean>;

  start(
    sessionStartedAt: number,
    onReading: (reading: SensorReading) => void
  ): Promise<void>;

  stop(): Promise<void>;
}
