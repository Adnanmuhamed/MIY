/**
 * Where Blinkit prices are read. Blinkit prices by dark store, so a spread of points covers the city;
 * each home uses the nearest one.
 */
export interface Zone {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export const ZONES: Zone[] = [
  { id: 'indiranagar', name: 'Indiranagar', lat: 12.9784, lng: 77.6408 },
  { id: 'koramangala', name: 'Koramangala', lat: 12.9352, lng: 77.6245 },
  { id: 'hsr', name: 'HSR Layout', lat: 12.9116, lng: 77.6389 },
  { id: 'jayanagar', name: 'Jayanagar', lat: 12.9299, lng: 77.5824 },
  { id: 'jp-nagar', name: 'JP Nagar', lat: 12.8925, lng: 77.5857 },
  { id: 'electronic-city', name: 'Electronic City', lat: 12.8452, lng: 77.6602 },
  { id: 'whitefield', name: 'Whitefield', lat: 12.9698, lng: 77.75 },
  { id: 'marathahalli', name: 'Marathahalli', lat: 12.9569, lng: 77.7011 },
  { id: 'hebbal', name: 'Hebbal', lat: 13.0358, lng: 77.597 },
  { id: 'yelahanka', name: 'Yelahanka', lat: 13.1007, lng: 77.5963 },
  { id: 'rajajinagar', name: 'Rajajinagar', lat: 12.9982, lng: 77.553 },
  { id: 'rr-nagar', name: 'Rajarajeshwari Nagar', lat: 12.9271, lng: 77.5155 },
];

/** Distance in km. Accurate enough inside one city. */
export function distance(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const x = (a.lng - b.lng) * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  return Math.hypot(a.lat - b.lat, x) * 111.2;
}
export const nearestZone = (at: { lat: number; lng: number }): Zone =>
  ZONES.reduce((best, z) => (distance(at, z) < distance(at, best) ? z : best));
