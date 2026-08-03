import { Barometer } from "expo-sensors";

import type { SensorReading, SensorSource, SensorSourceType } from "@/src/sensors/types";

type BarometerSubscription = ReturnType<typeof Barometer.addListener>;

export class PhoneBarometerSource implements SensorSource {
  readonly id = "phone-barometer";
  readonly type: SensorSourceType = "phone";
  readonly supportedSensors = ["barometer"];

  private subscription: BarometerSubscription | null = null;

  async isAvailable(): Promise<boolean> {
    try {
      return await Barometer.isAvailableAsync();
    } catch {
      return false;
    }
  }

  async start(
    sessionStartedAt: number,
    onReading: (reading: SensorReading) => void
  ): Promise<void> {
    if (this.subscription) {
      return;
    }

    const available = await this.isAvailable();
    if (!available) {
      throw new Error("この端末では気圧計を利用できません。");
    }

    Barometer.setUpdateInterval(1000);
    this.subscription = Barometer.addListener((measurement) => {
      const timestamp = Date.now();
      const elapsedMs = Math.max(0, timestamp - sessionStartedAt);

      onReading({
        timestamp,
        elapsedMs,
        sensorType: "barometer",
        value: measurement.pressure,
        unit: "hPa",
        sourceType: this.type,
        sourceId: this.id,
        metadata: {
          sensorTimestampSeconds: measurement.timestamp,
          relativeAltitude:
            typeof measurement.relativeAltitude === "number"
              ? measurement.relativeAltitude
              : null,
        },
      });
    });
  }

  async stop(): Promise<void> {
    this.subscription?.remove();
    this.subscription = null;
  }
}
