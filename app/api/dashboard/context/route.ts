import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonOk } from "@/lib/api/response";
import { fetchAqi, fetchWeather, geocodeCity } from "@/lib/life/context";
import { prisma } from "@/lib/prisma/client";

export async function GET() {
  try {
    const userId = await getUserId();
    const lifePrefs = await prisma.userLifePreferences.findUnique({ where: { userId } });

    if (!lifePrefs?.manualCity) {
      return jsonOk({ configured: false });
    }

    if (!lifePrefs.weatherEnabled && !lifePrefs.aqiEnabled) {
      return jsonOk({ configured: false });
    }

    const geo = await geocodeCity(lifePrefs.manualCity);

    const [weather, aqi] = await Promise.all([
      lifePrefs.weatherEnabled ? fetchWeather(geo.lat, geo.lon) : Promise.resolve(undefined),
      lifePrefs.aqiEnabled ? fetchAqi(geo.lat, geo.lon) : Promise.resolve(undefined),
    ]);

    return jsonOk({
      configured: true,
      context: { weather, aqi },
    });
  } catch (error) {
    return handleRouteError(error, "[dashboard/context/get]");
  }
}