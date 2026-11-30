"use client";

import Link from "next/link";
import { CloudSun, Wind } from "lucide-react";

import { aqiLabel, weatherCodeLabel, type AqiSnapshot, type WeatherSnapshot } from "@/lib/dashboard/weather-display";
import { cn } from "@/lib/utils";

export function DashboardEnvironmentChips({
  weather,
  aqi,
  configured,
  align = "start",
}: {
  weather?: WeatherSnapshot | null;
  aqi?: AqiSnapshot | null;
  /** undefined = hide row; false = prompt settings; true = show data or fallback */
  configured?: boolean;
  align?: "start" | "end";
}) {
  if (configured === undefined) return null;

  if (!configured) {
    return (
      <p
        className={cn(
          "max-w-md text-xs text-muted-foreground",
          align === "end" ? "text-right" : "text-left",
        )}
      >
        <Link href="/settings/life" className="underline underline-offset-2 hover:text-foreground">
          Add city in Life settings
        </Link>{" "}
        for weather & AQI
      </p>
    );
  }

  const hasWeather = weather && weather.temperatureC != null;
  const aqiInfo = aqiLabel(aqi?.usAqi);

  if (!hasWeather && aqi?.usAqi == null) {
    return (
      <p className="text-xs text-muted-foreground">Weather loading or unavailable…</p>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-wrap gap-2",
        align === "end" ? "justify-end" : "justify-start",
      )}
    >
      {hasWeather && (
        <div className="inline-flex items-center gap-1.5 rounded-full border bg-background/80 px-3 py-1.5 text-xs shadow-sm">
          <CloudSun className="size-3.5 text-amber-500" aria-hidden />
          <span className="font-medium tabular-nums">{Math.round(weather.temperatureC!)}°C</span>
          <span className="text-muted-foreground">{weatherCodeLabel(weather.weatherCode)}</span>
          {weather.precipitation != null && weather.precipitation > 0 && (
            <span className="text-muted-foreground">· {weather.precipitation}mm</span>
          )}
        </div>
      )}
      {aqi?.usAqi != null && (
        <div
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border bg-background/80 px-3 py-1.5 text-xs shadow-sm",
            aqiInfo.tone === "good" && "border-emerald-500/30",
            aqiInfo.tone === "moderate" && "border-amber-500/30",
            aqiInfo.tone === "poor" && "border-red-500/40",
          )}
        >
          <Wind className="size-3.5 text-sky-500" aria-hidden />
          <span className="font-medium">{aqiInfo.text}</span>
          {aqi.pm25 != null && (
            <span className="text-muted-foreground">· PM2.5 {aqi.pm25.toFixed(0)}</span>
          )}
        </div>
      )}
    </div>
  );
}