import test from "node:test";
import assert from "node:assert/strict";
import { voiceBudget, voiceLimits } from "../lib/vocal/ledger";

test("Paco Vocal · plafonds et tarif entiers obligatoires avant toute autorisation", () => {
  const valid = {
    PACO_VOICE_MONTHLY_BUDGET_CENTS: "10000",
    PACO_VOICE_MAX_BASE_MICROS: "0",
    PACO_VOICE_MAX_SECOND_MICROS: "1200",
  };
  const expected = {
    monthly: 100_000_000,
    daily: null,
    base: 0,
    perSecond: 1200,
  };
  assert.deepEqual(voiceBudget(valid), expected);
  assert.deepEqual(
    voiceBudget({ ...valid, PACO_VOICE_DAILY_BUDGET_CENTS: "22" }),
    { ...expected, daily: 220000 },
  );
  for (const key of Object.keys(valid)) {
    assert.equal(voiceBudget({ ...valid, [key]: undefined }), null);
  }
  for (const invalid of ["", "-1", "1.1", " 1", "1e3", "0", "99999999999"]) {
    assert.equal(
      voiceBudget({ ...valid, PACO_VOICE_MONTHLY_BUDGET_CENTS: invalid }),
      null,
    );
    assert.equal(
      voiceBudget({ ...valid, PACO_VOICE_DAILY_BUDGET_CENTS: invalid }),
      null,
    );
    assert.equal(
      voiceBudget({ ...valid, PACO_VOICE_MAX_SECOND_MICROS: invalid }),
      null,
    );
  }
  assert.equal(voiceBudget({ PACO_VOICE_DAILY_BUDGET_CENTS: "1000" }), null);
  assert.deepEqual(voiceLimits({ PACO_VOICE_MONTHLY_BUDGET_CENTS: "10" }), {
    monthly: 100000,
    daily: null,
  });
});
