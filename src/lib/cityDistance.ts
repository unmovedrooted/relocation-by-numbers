import { CITY_COORDINATES } from "./cityCoordinates";

/**
 * A planning estimate of the driving distance between two listed cities: the straight line between their Census coordinates plus an
 * allowance for roads not running straight. It is not a route.
 */
export const ROAD_ALLOWANCE = 1.2;

const EARTH_MILES = 3958.8;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function straightLineMiles(fromCity: string, toCity: string): number | null {
  const a = CITY_COORDINATES[fromCity];
  const b = CITY_COORDINATES[toCity];
  if (!a || !b) return null;
  const dLat = radians(b[0] - a[0]);
  const dLon = radians(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a[0])) * Math.cos(radians(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_MILES * Math.asin(Math.sqrt(h));
}

/** Alaska and Hawaii moves cross water or Canada, where a straight line says little about the drive. */
const farOff = (cityId: string) => /-(ak|hi)$/.test(cityId);

/**
 * Estimated driving miles, or null when it cannot be estimated: a city is missing or not listed, both are the same city, or the move
 * involves Alaska or Hawaii.
 */
export function estimatedDrivingMiles(fromCity: string, toCity: string): number | null {
  if (fromCity === toCity || farOff(fromCity) || farOff(toCity)) return null;
  const line = straightLineMiles(fromCity, toCity);
  return line === null ? null : Math.max(1, Math.round(line * ROAD_ALLOWANCE));
}
