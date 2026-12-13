// Official source: https://dev-portal.at.govt.nz/realtime-api
export const AT_POSITIONS = 'https://api.at.govt.nz/realtime/legacy/vehiclelocations';
export const SNAPSHOT_NAME = 'auckland-transport-positions-v1';
export const MAX_FIX_AGE_S = 120;
const MAX_VEHICLES = 3000;

const number = (value) => (
  (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value)) ? Number(value) : null
);
const text = (value) => (typeof value === 'string' && value.length > 0 && value.length <= 100 ? value : null);
function providerTime(value, nowSeconds) {
  const n = number(value);
  return Number.isSafeInteger(n) && n > 0 && n <= nowSeconds + 30 ? n : null;
}

export function buildSnapshot(input, nowMs) {
  // AT's gateway can wrap the GTFS message in {status,response}.
  const feed = input?.response ?? input;
  if (!feed?.header || !Array.isArray(feed.entity)) throw new Error('invalid_feed');
  const now = Math.floor(nowMs / 1000);
  const headerTime = providerTime(feed.header.timestamp, now);
  if (headerTime != null && now - headerTime > MAX_FIX_AGE_S) throw new Error('stale_feed');
  // A differential feed cannot safely replace a complete network snapshot.
  const incrementality = feed.header.incrementality;
  if (incrementality != null && ![0, '0', 'FULL_DATASET'].includes(incrementality)) throw new Error('invalid_feed');
  const vehicles = new Map();
  for (const entity of feed.entity) {
    const v = entity?.vehicle;
    if (!v || entity.is_deleted) continue;
    const vehicle_id = text(v.vehicle?.id), latitude = number(v.position?.latitude), longitude = number(v.position?.longitude);
    const timestamp = providerTime(v.timestamp, now);
    // Broad Auckland limits match Auckland Live; never manufacture a fix time from the feed header.
    if (!vehicle_id || timestamp == null || now - timestamp > MAX_FIX_AGE_S ||
      latitude == null || latitude < -37.38 || latitude > -36.28 ||
      longitude == null || longitude < 174.30 || longitude > 175.38) continue;
    const bearing = number(v.position.bearing);
    const position = {
      vehicle_id, route_id: text(v.trip?.route_id), trip_id: text(v.trip?.trip_id),
      latitude, longitude, timestamp, bearing: bearing != null && bearing >= 0 && bearing <= 360 ? bearing : null,
    };
    if ((vehicles.get(vehicle_id)?.timestamp ?? 0) < timestamp) vehicles.set(vehicle_id, position);
    if (vehicles.size > MAX_VEHICLES) throw new Error('invalid_feed');
  }
  if (!vehicles.size) throw new Error('no_fresh_fixes');
  return {
    vehicles: [...vehicles.values()], count: vehicles.size,
    timestamp: headerTime == null ? null : headerTime * 1000,
    source: { name: 'Auckland Transport', url: 'https://dev-portal.at.govt.nz/realtime-api' },
    licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/', attribution: 'Contains Auckland Transport data' },
  };
}

export function availableSnapshot(snapshot, nowMs) {
  if (!snapshot || !Array.isArray(snapshot.vehicles)) return null;
  const now = Math.floor(nowMs / 1000);
  const vehicles = snapshot.vehicles.filter((vehicle) => providerTime(vehicle.timestamp, now) != null && now - vehicle.timestamp <= MAX_FIX_AGE_S);
  return vehicles.length ? { ...snapshot, vehicles, count: vehicles.length } : null;
}

export function json(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}
