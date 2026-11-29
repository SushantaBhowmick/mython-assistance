import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { fetchAqi, fetchNews, fetchWeather, geocodeCity } from "@/lib/life/context";
import { prisma } from "@/lib/prisma/client";

export async function GET(request: Request) {
  try {
    const userId = await getUserId();
    const params = new URL(request.url).searchParams;
    const kind = params.get("kind") ?? "weather";

    const prefs = await prisma.userLifePreferences.findUnique({ where: { userId } });
    let lat = Number(params.get("lat"));
    let lon = Number(params.get("lon"));

    if ((!lat || !lon) && prefs?.manualCity) {
      const geo = await geocodeCity(prefs.manualCity);
      lat = geo.lat;
      lon = geo.lon;
    }

    if (kind === "news") {
      const topic = params.get("topic") ?? prefs?.newsTopics?.[0] ?? "technology";
      if (!prefs?.newsTopics?.length) {
        return jsonOk({ enabled: false, items: [] });
      }
      const payload = (await fetchNews(topic)) as Record<string, unknown>;
      return jsonOk({ enabled: true, ...payload });
    }

    if (kind === "weather" && !prefs?.weatherEnabled) {
      return jsonOk({ enabled: false });
    }
    if (kind === "aqi" && !prefs?.aqiEnabled) {
      return jsonOk({ enabled: false });
    }
    if (!lat || !lon) {
      return jsonError("Enable location or set manual city in Life settings", 400);
    }

    if (kind === "aqi") {
      const aqi = (await fetchAqi(lat, lon)) as Record<string, unknown>;
      return jsonOk({ enabled: true, ...aqi });
    }

    const weather = (await fetchWeather(lat, lon)) as Record<string, unknown>;
    return jsonOk({ enabled: true, ...weather });
  } catch (error) {
    return handleRouteError(error, "[life/context]");
  }
}