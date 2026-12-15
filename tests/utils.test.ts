import { describe, expect, it } from "vitest";

import { csv, dateStr, ensureList } from "../src";

describe("csv", () => {
  it("returns strings unchanged", () => {
    expect(csv("1,2,3")).toBe("1,2,3");
  });

  it("converts a single number to text", () => {
    expect(csv(7)).toBe("7");
  });

  it("joins lists and other iterables with commas", () => {
    expect(csv([1, 2, 3])).toBe("1,2,3");
    expect(csv(new Set([4, 5]))).toBe("4,5");
  });
});

describe("dateStr", () => {
  it("returns undefined for missing values", () => {
    expect(dateStr(null)).toBeUndefined();
    expect(dateStr(undefined)).toBeUndefined();
  });

  it("returns strings unchanged, including months for climatology", () => {
    expect(dateStr("2024-01-31")).toBe("2024-01-31");
    expect(dateStr("01")).toBe("01");
  });

  it("formats Date objects with their local date, zero padded", () => {
    expect(dateStr(new Date(2024, 0, 5))).toBe("2024-01-05");
    // Late local time must not move to the next day
    expect(dateStr(new Date(2024, 11, 31, 23, 59))).toBe("2024-12-31");
  });
});

describe("ensureList", () => {
  it("returns an empty list for missing values", () => {
    expect(ensureList(null)).toEqual([]);
    expect(ensureList(undefined)).toEqual([]);
  });

  it("returns lists unchanged and wraps single items", () => {
    expect(ensureList([1, 2])).toEqual([1, 2]);
    expect(ensureList({ id: 1 })).toEqual([{ id: 1 }]);
  });
});
