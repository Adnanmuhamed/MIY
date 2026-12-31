/** The map is native only. The web build is for development and uses search. */
export interface Point {
  lat: number;
  lng: number;
}
export const mapWorks = false;
export const PinMap = (_: { at: Point; onMove: (at: Point) => void }) => null;
