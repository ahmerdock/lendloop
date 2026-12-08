import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  daysBetween,
  isIsoDate,
  rangesOverlap,
} from "../convex/lib/dates.ts";

test("isIsoDate validates real calendar dates only", () => {
  assert.equal(isIsoDate("2026-12-08"), true);
  assert.equal(isIsoDate("2026-02-30"), false);
  assert.equal(isIsoDate("2026-1-5"), false);
  assert.equal(isIsoDate("not a date"), false);
});

test("addDays and daysBetween cross month and year boundaries", () => {
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(daysBetween("2026-12-30", "2027-01-02"), 3);
});

test("rangesOverlap treats ranges as inclusive", () => {
  const a = { startDate: "2026-12-10", endDate: "2026-12-12" };
  assert.equal(
    rangesOverlap(a, { startDate: "2026-12-12", endDate: "2026-12-14" }),
    true,
  );
  assert.equal(
    rangesOverlap(a, { startDate: "2026-12-13", endDate: "2026-12-14" }),
    false,
  );
  assert.equal(
    rangesOverlap(a, { startDate: "2026-12-01", endDate: "2026-12-31" }),
    true,
  );
});
