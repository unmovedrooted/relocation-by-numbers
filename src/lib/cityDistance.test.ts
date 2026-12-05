import { describe, expect, it } from "vitest";
import { CITIES } from "./cities";
import { CITY_COORDINATES } from "./cityCoordinates";
import { ROAD_ALLOWANCE, estimatedDrivingMiles, straightLineMiles } from "./cityDistance";

describe("city distance estimates", () => {
  it("has coordinates for every named city and for nothing else", () => {
    const named = CITIES.filter((c) => !c.id.startsWith("other-")).map((c) => c.id).sort();
    expect(Object.keys(CITY_COORDINATES).sort()).toEqual(named);
  });

  it("measures known straight-line distances", () => {
    expect(straightLineMiles("chicago-il", "austin-tx")).toBeGreaterThan(955);
    expect(straightLineMiles("chicago-il", "austin-tx")).toBeLessThan(995);
    expect(straightLineMiles("nyc-ny", "la-ca")).toBeGreaterThan(2_420);
    expect(straightLineMiles("nyc-ny", "la-ca")).toBeLessThan(2_500);
  });

  it("adds the road allowance, the same in both directions", () => {
    const miles = estimatedDrivingMiles("chicago-il", "austin-tx")!;
    expect(miles).toBe(Math.round(straightLineMiles("chicago-il", "austin-tx")! * ROAD_ALLOWANCE));
    expect(estimatedDrivingMiles("austin-tx", "chicago-il")).toBe(miles);
  });

  it("gives no estimate when a straight line would mislead or a place is unknown", () => {
    for (const [a, b] of [["chicago-il", "chicago-il"], ["chicago-il", "other-oh"], ["", "austin-tx"], ["anchorage-ak", "seattle-wa"], ["la-ca", "honolulu-hi"]]) expect(estimatedDrivingMiles(a, b), `${a} ${b}`).toBeNull();
  });
});
