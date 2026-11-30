import assert from "node:assert/strict";
import test from "node:test";
import { getDemoTeamToday } from "../lib/demo-team-time";

test("gets the calendar date in the Demo Team time zone", () => {
  assert.equal(
    getDemoTeamToday(new Date("2026-11-29T17:00:00.000Z")),
    "2026-11-30",
  );
});
