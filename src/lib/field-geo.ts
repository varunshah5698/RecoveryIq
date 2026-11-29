/**
 * Approximate geography for field cases.
 *
 * Borrowers are stored with city + PIN only (never a precise address), so the
 * atlas plots a deterministic offset around the city centre. The same case
 * always resolves to the same point, which keeps the map stable without
 * pretending to know a real doorstep.
 */
export const FIELD_CITY_GEO: Record<string, { lat: number; lng: number }> = {
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Thane: { lat: 19.2183, lng: 72.9781 },
  Pune: { lat: 18.5204, lng: 73.8567 },
  Nagpur: { lat: 21.1458, lng: 79.0882 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Noida: { lat: 28.5355, lng: 77.391 },
  Gurugram: { lat: 28.4595, lng: 77.0266 },
  Jaipur: { lat: 26.9124, lng: 75.7873 },
  Lucknow: { lat: 26.8467, lng: 80.9462 },
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mysuru: { lat: 12.2958, lng: 76.6394 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Kolkata: { lat: 22.5726, lng: 88.3639 },
  Patna: { lat: 25.5941, lng: 85.1376 },
  Ahmedabad: { lat: 23.0225, lng: 72.5714 },
  Surat: { lat: 21.1702, lng: 72.8311 },
  Bhopal: { lat: 23.2599, lng: 77.4126 },
};

export const INDIA_BOUNDS: [[number, number], [number, number]] = [
  [68.0, 6.6],
  [97.5, 35.8],
];

function hash(value: string) {
  let seed = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    seed ^= value.charCodeAt(index);
    seed = Math.imul(seed, 16777619);
  }
  return seed >>> 0;
}

export function syntheticBorrowerPoint(city: string, pincode: string, caseId: string) {
  const base = FIELD_CITY_GEO[city] ?? { lat: 21.1458, lng: 79.0882 };
  const hashValue = hash(`${city}|${pincode}|${caseId}`);
  const angle = ((hashValue % 360) / 180) * Math.PI;
  const radius = 0.012 + (((hashValue >>> 9) % 100) / 100) * 0.055;
  return {
    lat: Number((base.lat + Math.sin(angle) * radius).toFixed(5)),
    lng: Number((base.lng + Math.cos(angle) * radius * 0.92).toFixed(5)),
  };
}
