import test from "node:test";
import assert from "node:assert/strict";
import { predict } from "../web/model.js";
import { simulate, assignThird, groups } from "../web/cup.js";
import { fit, train, metrics } from "../research/train.js";
import s from "../web/study.json" with { type: "json" };
import history from "../research/history.json" with { type: "json" };
test("frozen states exclude same day and future fixtures", () => {
  assert.equal(history.at(-1)[0], "2026-06-10");
  const cutoff = "2000-01-01";
  assert.deepEqual(
    fit(history, cutoff),
    fit(
      history.filter((r) => r[0] < cutoff),
      cutoff,
    ),
  );
  assert.deepEqual(
    fit(history, cutoff),
    fit([...history, [cutoff, "Spain", "France", 15, 0, 0, 0, 0]], cutoff),
  );
});
test("re-estimating the study reproduces the published model, results and metrics", () => {
  const fresh = train();
  assert.deepEqual(
    JSON.parse(
      JSON.stringify(fresh, (_, v) =>
        typeof v === "number" ? +v.toFixed(9) : v,
      ),
    ),
    s,
  );
  assert.equal(s.metrics.validation.n, 144);
  assert.equal(s.metrics.qatar.n, 48);
  assert.equal(s.metrics.cup.n, 104);
  assert.equal(s.actual.teams.Spain.stage, "champion");
  assert.equal(s.actual.hits, 18);
  assert.deepEqual(s.games.at(-1).ft, [0, 0]);
  assert.deepEqual(s.games.at(-1).et, [1, 0]);
});
test("proper scores agree with hand calculation", () => {
  const r = metrics([{ p: [0.5, 0.25, 0.25], goals: [3, 1], x: 2, y: 1 }]);
  assert.equal(r.brier, 0.375);
  assert.equal(r.loss, Math.log(2));
  assert.equal(r.mae, 0.5);
});
test("valid symmetric distributions across all matchups and no negative low scores", () => {
  for (const a of Object.values(s.teams))
    for (const b of Object.values(s.teams)) {
      const { grid, probabilities: p } = predict(a, b, s.model);
      const q = predict(b, a, s.model).probabilities;
      assert.ok(grid.flat().every((v) => v >= 0));
      assert.ok(Math.abs(p[0] + p[1] + p[2] - 1) < 1e-10);
      assert.ok(Math.abs(p[0] - q[2]) < 1e-10);
    }
});
test("all 495 combinations fit the round of 32 without third-place rematches", () => {
  let n = 0;
  for (let i = 0; i < 4096; i++) {
    const set = groups.filter((_, j) => i & (1 << j));
    if (set.length !== 8) continue;
    const map = assignThird(set);
    assert.deepEqual(Object.values(map).sort(), set);
    for (const [slot, g] of Object.entries(map)) assert.notEqual(slot[0], g);
    n++;
  }
  assert.equal(n, 495);
});
test("seeded tournament conserves field sizes, ignores outcomes and supports scenarios", () => {
  const n = 64,
    r = simulate(s, n, 42);
  const blind = {
    ...s,
    games: s.games.slice(0, 72).map(({ a, b, group }) => ({ a, b, group })),
  };
  assert.deepEqual(r, simulate(blind, n, 42));
  assert.notDeepEqual(r.count, simulate(s, n, 42, "France", 100).count);
  for (const [i, size] of [32, 16, 8, 4, 2, 1].entries())
    assert.equal(
      Object.values(r.count).reduce((a, c) => a + c[i], 0),
      n * size,
    );
  assert.equal(
    new Set(
      Object.values(r.bracket)
        .slice(0, 16)
        .flatMap((m) => [m.a, m.b]),
    ).size,
    32,
  );
  assert.equal(Object.keys(r.bracket).length, 31);
});
