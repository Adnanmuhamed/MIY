import type { AreaResult, AreaView } from '@miy/shared';
import data from '../../data/areas.json';
import { distance } from '../config/zones';

/** Bengaluru localities, from OpenStreetMap contributors (ODbL). Rank 0 is a well-known area. */
const AREAS = (data as [string, number, number, number][]).map(([name, lat, lng, rank]) => ({
  name,
  lat,
  lng,
  rank,
}));
const CENTRE = { lat: 12.9716, lng: 77.5946 };
/** The city and its edges. Further out, Blinkit prices would not be right. */
const CITY_KM = 32;

export function searchAreas(query: string): AreaView[] {
  const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');
  const q = plain(query);
  if (!q)
    return AREAS.filter((a) => a.rank === 0)
      .slice(0, 8)
      .map(view);
  const score = (name: string, rank: number) => {
    const n = plain(name);
    if (n === q) return -1;
    if (n.startsWith(q)) return rank;
    if (
      name
        .toLowerCase()
        .split(/[\s,-]+/)
        .some((w) => w.startsWith(q))
    )
      return 4 + rank;
    return n.includes(q) ? 8 + rank : null;
  };
  return AREAS.flatMap((a) => {
    const s = score(a.name, a.rank);
    return s === null || distance(a, CENTRE) > CITY_KM ? [] : [{ a, s }];
  })
    .sort((x, y) => x.s - y.s || x.a.name.length - y.a.name.length)
    .slice(0, 12)
    .map(({ a }) => view(a));
}

/** Names a point on the map. A well-known area wins over a tiny one that is only a little nearer. */
export function nameOf(at: { lat: number; lng: number }): AreaResult {
  if (distance(at, CENTRE) > CITY_KM) return { area: null, inBengaluru: false };
  const best = AREAS.map((a) => ({ a, d: distance(a, at) + a.rank * 0.35 })).sort(
    (x, y) => x.d - y.d,
  )[0]!;
  return { area: { name: best.a.name, lat: at.lat, lng: at.lng }, inBengaluru: true };
}
const view = ({ name, lat, lng }: AreaView): AreaView => ({ name, lat, lng });
