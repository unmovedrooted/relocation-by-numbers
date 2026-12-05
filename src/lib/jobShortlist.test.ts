import { describe, expect, it } from "vitest";
import { SHORTLIST_LIMIT, parseShortlist, sameOffer } from "./jobShortlist";

const kept = { id: "a", job: { city: "austin-tx", salary: "100000" }, terms: { signing: "5000" } };

describe("kept job offers", () => {
  it("reads back what was stored", () => {
    expect(parseShortlist(JSON.stringify([kept]))).toEqual([kept]);
  });
  it("drops anything unreadable and keeps no more than the limit", () => {
    for (const raw of [null, "", "{", "{}", "[1,null,{}]", JSON.stringify([{ id: 4, job: {}, terms: {} }])]) expect(parseShortlist(raw)).toEqual([]);
    expect(parseShortlist(JSON.stringify(Array(9).fill(kept)))).toHaveLength(SHORTLIST_LIMIT);
    expect(parseShortlist(JSON.stringify([{ ...kept, job: { salary: 1, city: "x" } }]))[0].job).toEqual({ city: "x" });
  });
  it("knows when two offers hold the same figures", () => {
    expect(sameOffer(kept, { job: { salary: "100000", city: "austin-tx", bonus: "" }, terms: { signing: "5000" } })).toBe(true);
    expect(sameOffer(kept, { ...kept, terms: { signing: "6000" } })).toBe(false);
  });
});
