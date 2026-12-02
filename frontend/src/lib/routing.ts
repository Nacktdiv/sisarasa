export interface RoutePoint {
  lat: number;
  lng: number;
}

export interface RoadRouteResult {
  coordinates: [number, number][];
  isRoadRoute: boolean;
  distanceMeters: number | null;
  durationSeconds: number | null;
}

const OSRM_DRIVING_BASE = 'https://router.project-osrm.org/route/v1/driving';
const CACHE_LIMIT = 64;
const routeCache = new Map<string, RoadRouteResult>();

function quantizeCoord(value: number): number {
  // ~37 m grid quantization prevents spamming OSRM during idle GPS jitter.
  return Math.round(value * 3000) / 3000;
}

function buildCacheKey(points: RoutePoint[]): string {
  return points
    .map((point) => `${quantizeCoord(point.lat).toFixed(4)},${quantizeCoord(point.lng).toFixed(4)}`)
    .join(';');
}

function straightFallback(points: RoutePoint[]): RoadRouteResult {
  return {
    coordinates: points.map((point) => [point.lat, point.lng]),
    isRoadRoute: false,
    distanceMeters: null,
    durationSeconds: null,
  };
}

export function resolveDeliveryWaypoints(params: {
  merchant?: RoutePoint | null;
  buyer?: RoutePoint | null;
  driver?: RoutePoint | null;
  deliveryStatus?: string | null;
}): RoutePoint[] {
  const { merchant, buyer, driver, deliveryStatus } = params;

  if (driver && buyer && (deliveryStatus === 'on_the_way' || deliveryStatus === 'in_transit')) {
    return [driver, buyer];
  }

  if (driver && merchant && buyer) {
    return [driver, merchant, buyer];
  }

  if (driver && merchant) {
    return [driver, merchant];
  }

  const fallbackPoints: RoutePoint[] = [];
  if (merchant) fallbackPoints.push(merchant);
  if (driver) fallbackPoints.push(driver);
  if (buyer) fallbackPoints.push(buyer);
  return fallbackPoints;
}

/**
 * Fetches an effective street route from OpenStreetMap OSRM with memory caching (>=30m grid)
 * and gracefully falls back to direct coordinates only when OSRM cannot be reached.
 */
export async function fetchEffectiveRoadRoute(
  waypoints: RoutePoint[],
  signal?: AbortSignal,
): Promise<RoadRouteResult> {
  if (waypoints.length < 2) {
    return straightFallback(waypoints);
  }

  const cacheKey = buildCacheKey(waypoints);
  const cached = routeCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const coordsPath = waypoints
    .map((point) => `${point.lng.toFixed(6)},${point.lat.toFixed(6)}`)
    .join(';');
  const url = `${OSRM_DRIVING_BASE}/${coordsPath}?overview=full&geometries=geojson`;

  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), 4500);
  const onParentAbort = () => timeoutController.abort();
  signal?.addEventListener('abort', onParentAbort);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: timeoutController.signal,
    });

    if (!response.ok) {
      return straightFallback(waypoints);
    }

    const payload = (await response.json()) as {
      code?: string;
      routes?: {
        distance?: number;
        duration?: number;
        geometry?: {
          coordinates?: [number, number][];
        };
      }[];
    };

    const route = payload.routes?.[0];
    const rawCoords = route?.geometry?.coordinates;
    if (payload.code !== 'Ok' || !Array.isArray(rawCoords) || rawCoords.length < 2) {
      return straightFallback(waypoints);
    }

    // OSRM GeoJSON uses [lng, lat]; Leaflet requires [lat, lng].
    const latLngCoords: [number, number][] = rawCoords.map(([lng, lat]) => [lat, lng]);
    const result: RoadRouteResult = {
      coordinates: latLngCoords,
      isRoadRoute: true,
      distanceMeters: typeof route?.distance === 'number' ? Math.round(route.distance) : null,
      durationSeconds: typeof route?.duration === 'number' ? Math.round(route.duration) : null,
    };

    if (routeCache.size >= CACHE_LIMIT) {
      const oldestKey = routeCache.keys().next().value;
      if (oldestKey !== undefined) {
        routeCache.delete(oldestKey);
      }
    }
    routeCache.set(cacheKey, result);

    return result;
  } catch {
    return straightFallback(waypoints);
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onParentAbort);
  }
}

export function formatRoadRouteEta(route: RoadRouteResult | null): string | null {
  if (!route || !route.isRoadRoute || route.distanceMeters === null) {
    return null;
  }
  const kmText =
    route.distanceMeters >= 1000
      ? `${(route.distanceMeters / 1000).toFixed(1)} km`
      : `${route.distanceMeters} m`;
  const minutes =
    route.durationSeconds !== null ? Math.max(1, Math.round(route.durationSeconds / 60)) : null;

  return minutes !== null ? `Rute Jalan · ${kmText} (±${minutes} mnt)` : `Rute Jalan · ${kmText}`;
}
