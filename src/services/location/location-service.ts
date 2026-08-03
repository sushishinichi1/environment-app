import * as Location from "expo-location";

import type { SessionLocation } from "@/src/database/measurement-repository";
import { getErrorMessage } from "@/src/utils/error-message";

const LOCATION_TIMEOUT_MS = 15000;

export type LocationFailureReason = "permission-denied" | "services-disabled" | "timeout" | "error";

export type OneTimeLocationResult =
  | {
      status: "success";
      location: SessionLocation;
    }
  | {
      status: "failure";
      reason: LocationFailureReason;
      message: string;
    };

function timeoutAfter(ms: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => {
      reject(new Error("\u4f4d\u7f6e\u60c5\u5831\u306e\u53d6\u5f97\u304c\u30bf\u30a4\u30e0\u30a2\u30a6\u30c8\u3057\u307e\u3057\u305f\u3002"));
    }, ms);
  });
}

export class LocationService {
  async getCurrentLocationOnce(): Promise<OneTimeLocationResult> {
    try {
      let permission = await Location.getForegroundPermissionsAsync();

      if (!permission.granted && permission.canAskAgain) {
        permission = await Location.requestForegroundPermissionsAsync();
      }

      if (!permission.granted) {
        return {
          status: "failure",
          reason: "permission-denied",
          message: "\u4f4d\u7f6e\u60c5\u5831\u306e\u6a29\u9650\u304c\u8a31\u53ef\u3055\u308c\u3066\u3044\u307e\u305b\u3093\u3002",
        };
      }

      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        return {
          status: "failure",
          reason: "services-disabled",
          message: "\u7aef\u672b\u306e\u4f4d\u7f6e\u60c5\u5831\u30b5\u30fc\u30d3\u30b9\u304c\u7121\u52b9\u3067\u3059\u3002",
        };
      }

      const currentLocation = await Promise.race([
        Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
          mayShowUserSettingsDialog: true,
        }),
        timeoutAfter(LOCATION_TIMEOUT_MS),
      ]);

      return {
        status: "success",
        location: {
          latitude: currentLocation.coords.latitude,
          longitude: currentLocation.coords.longitude,
          accuracy: currentLocation.coords.accuracy,
          timestamp: currentLocation.timestamp,
        },
      };
    } catch (error) {
      const message = getErrorMessage(error);
      const isTimeout = message.includes("\u30bf\u30a4\u30e0\u30a2\u30a6\u30c8");

      return {
        status: "failure",
        reason: isTimeout ? "timeout" : "error",
        message: isTimeout
          ? message
          : `\u4f4d\u7f6e\u60c5\u5831\u306e\u53d6\u5f97\u306b\u5931\u6557\u3057\u307e\u3057\u305f: ${message}`,
      };
    }
  }
}
