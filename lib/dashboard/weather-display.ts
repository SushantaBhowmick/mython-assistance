export type WeatherSnapshot = {
  temperatureC?: number;
  precipitation?: number;
  weatherCode?: number;
};

export type AqiSnapshot = {
  usAqi?: number;
  pm25?: number;
};

export function weatherCodeLabel(code?: number): string {
  if (code == null) return "Weather";
  if (code === 0) return "Clear";
  if (code <= 3) return "Partly cloudy";
  if (code <= 48) return "Fog";
  if (code <= 57) return "Drizzle";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Showers";
  if (code <= 86) return "Snow showers";
  if (code >= 95) return "Thunderstorm";
  return "Cloudy";
}

export function aqiLabel(usAqi?: number): { text: string; tone: "good" | "moderate" | "poor" | "unknown" } {
  if (usAqi == null || !Number.isFinite(usAqi)) {
    return { text: "AQI —", tone: "unknown" };
  }
  if (usAqi <= 50) return { text: `AQI ${Math.round(usAqi)} · Good`, tone: "good" };
  if (usAqi <= 100) return { text: `AQI ${Math.round(usAqi)} · Moderate`, tone: "moderate" };
  if (usAqi <= 150) return { text: `AQI ${Math.round(usAqi)} · Unhealthy (sensitive)`, tone: "moderate" };
  return { text: `AQI ${Math.round(usAqi)} · Poor`, tone: "poor" };
}