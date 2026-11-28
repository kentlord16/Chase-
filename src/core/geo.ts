const R = 6371008.8;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres. */
export function haversine(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const dLat = rad(bLat - aLat);
  const dLon = rad(bLon - aLon);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Move a point by metres north / east (good enough for short hops). */
export function offset(lat: number, lon: number, north: number, east: number): [number, number] {
  const dLat = north / R;
  const dLon = east / (R * Math.cos(rad(lat)));
  return [lat + (dLat * 180) / Math.PI, lon + (dLon * 180) / Math.PI];
}
