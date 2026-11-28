import type { PharmacyResponse } from '../api/types'

export interface RoutePlan {
  coordinates: Array<[number, number]>
  distanceMeters: number
  durationSeconds: number
  orderedPharmacies: PharmacyResponse[]
  error?: string
}

interface OsrmWaypoint {
  waypoint_index?: number
  location?: [number, number]
}

interface OsrmPath {
  geometry?: { coordinates?: Array<[number, number]> }
  distance?: number
  duration?: number
}

const OSRM_BASE = 'https://router.project-osrm.org'

export function orderPharmaciesByTrip(
  pharmacies: PharmacyResponse[],
  waypoints: OsrmWaypoint[] | undefined,
): PharmacyResponse[] {
  if (!waypoints || waypoints.length < pharmacies.length + 1) return pharmacies
  return waypoints
    .slice(1)
    .map((waypoint, index) => ({ waypoint, pharmacy: pharmacies[index] }))
    .sort((left, right) => (left.waypoint.waypoint_index ?? 0) - (right.waypoint.waypoint_index ?? 0))
    .map((entry) => entry.pharmacy)
}

export async function calculateRoadRoute(
  origin: { latitude: number; longitude: number },
  pharmacies: PharmacyResponse[],
  signal?: AbortSignal,
): Promise<RoutePlan> {
  const stops = pharmacies.filter(
    (pharmacy) => pharmacy.latitude != null && pharmacy.longitude != null,
  )
  if (stops.length === 0) {
    return { coordinates: [], distanceMeters: 0, durationSeconds: 0, orderedPharmacies: [] }
  }

  const coordinates = [
    `${origin.longitude},${origin.latitude}`,
    ...stops.map((pharmacy) => `${pharmacy.longitude},${pharmacy.latitude}`),
  ].join(';')

  const path = stops.length === 1 ? 'route' : 'trip'
  const params = new URLSearchParams({
    overview: 'full',
    geometries: 'geojson',
    steps: 'false',
  })
  if (path === 'trip') {
    params.set('source', 'first')
    params.set('roundtrip', 'false')
  }

  const response = await fetch(`${OSRM_BASE}/${path}/v1/driving/${coordinates}?${params}`, {
    signal,
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    throw new Error(`Road routing is unavailable (${response.status}).`)
  }
  const body = (await response.json()) as {
    code?: string
    message?: string
    routes?: OsrmPath[]
    trips?: OsrmPath[]
    waypoints?: OsrmWaypoint[]
  }
  const chosen = (body.routes ?? body.trips ?? [])[0]
  const geometry = chosen?.geometry?.coordinates
  if (body.code !== 'Ok' || !geometry || geometry.length < 2) {
    throw new Error(body.message || 'No drivable route was returned.')
  }

  return {
    coordinates: geometry.map(([longitude, latitude]) => [latitude, longitude]),
    distanceMeters: chosen.distance ?? 0,
    durationSeconds: chosen.duration ?? 0,
    orderedPharmacies: path === 'trip' ? orderPharmaciesByTrip(stops, body.waypoints) : stops,
  }
}
