import { readFileSync, writeFileSync } from "node:fs";
import { predict } from "../web/model.js";
import { pathToFileURL } from "node:url";
const read = (name) =>
  JSON.parse(readFileSync(new URL(name + ".json", import.meta.url)));
const sum = (values) => values.reduce((a, b) => a + b, 0);
export function fit(rows, cutoff) {
  const state = new Map();
  function team(name) {
    if (!state.has(name))
      state.set(name, {
        elo: 1500,
        attack: 0,
        concede: 0,
        form: [],
        played: 0,
      });
    return state.get(name);
  }
  let previous,
    count = 0;
  for (const [date, left, right, x, y, home, friendly] of rows) {
    if (date >= cutoff) continue;
    if (previous > date) throw Error("Unsorted results");
    previous = date;
    count++;
    const a = team(left),
      b = team(right);
    const diff = a.elo - b.elo + 60 * home;
    const expected = 1 / (1 + 10 ** (-diff / 400));
    const step = (friendly ? 12 : 28) * Math.sqrt(Math.max(1, Math.abs(x - y)));
    const delta = step * ((1 + Math.sign(x - y)) / 2 - expected);
    a.elo += delta;
    b.elo -= delta;
    // Smooth goal residuals relative to opponent strength. Limit outlier influence.
    const dx = Math.min(5, x) - Math.min(4, 1.26 * Math.exp(0.00165 * diff));
    const dy = Math.min(5, y) - Math.min(4, 1.26 * Math.exp(-0.00165 * diff));
    for (const [t, scored, allowed, result] of [
      [a, dx, dy, x - y],
      [b, dy, dx, y - x],
    ]) {
      t.attack = 0.92 * t.attack + 0.08 * scored;
      t.concede = 0.92 * t.concede + 0.08 * allowed;
      t.form = [
        ...t.form.slice(-4),
        result === 0 ? "D" : result > 0 ? "W" : "L",
      ];
      t.played++;
    }
  }
  return { state, count, previous };
}
export function metrics(samples) {
  const n = samples.length,
    cm = Array.from({ length: 3 }, () => [0, 0, 0]);
  const bins = Array.from({ length: 5 }, () => ({ n: 0, p: 0, hits: 0 }));
  let loss = 0,
    brier = 0,
    mae = 0;
  for (const {
    p,
    x,
    y,
    goals: [a, b],
  } of samples) {
    const truth = 1 + Math.sign(b - a),
      confidence = Math.max(...p);
    const best = p.indexOf(confidence);
    cm[truth][best]++;
    const bin = bins[Math.min(4, Math.floor(confidence * 5))];
    bin.n++;
    bin.p += confidence;
    bin.hits += Number(truth === best);
    loss -= Math.log(p[truth]);
    brier += sum(p.map((v, i) => (v - Number(i === truth)) ** 2));
    mae += Math.abs(x - a) + Math.abs(y - b);
  }
  const correct = sum(cm.map((row, i) => row[i]));
  const f1 = cm.map(
    (row, i) => (2 * row[i]) / (sum(row) + sum(cm.map((r) => r[i])) || 1),
  );
  return {
    n,
    accuracy: correct / n,
    macro: sum(f1) / 3,
    loss: loss / n,
    brier: brier / n,
    mae: mae / (2 * n),
    ece: sum(bins.map((b) => Math.abs(b.hits - b.p))) / n,
    cm,
    bins,
  };
}
const homeEdge = (a, b) =>
  Number(["United States", "Canada", "Mexico"].includes(a)) -
  Number(["United States", "Canada", "Mexico"].includes(b));
function score(model, matches) {
  return metrics(
    matches.map(({ a, b, home, goals }) => {
      const { x, y, probabilities } = predict(a, b, model, home);
      return { x, y, p: probabilities, goals };
    }),
  );
}
export function select(folds) {
  const candidates = [];
  for (const base of [1.16, 1.28, 1.4]) {
    for (const scale of [0, 0.0013, 0.0017, 0.0021]) {
      for (const form of scale ? [0, 0.16] : [0]) {
        for (const rho of scale ? [0, -0.07] : [0]) {
          const model = { base, scale, form, rho };
          const report = score(model, folds);
          candidates.push({ model, report });
        }
      }
    }
  }
  return candidates.sort((a, b) => a.report.loss - b.report.loss);
}
function historical(rows, year) {
  const games = rows.filter((r) => r[0].startsWith(year) && r[7]).slice(0, 48);
  if (
    games.length !== 48 ||
    games.at(-1)[0] === rows.filter((r) => r[0].startsWith(year) && r[7])[48][0]
  )
    throw Error("Group boundary");
  const { state } = fit(rows, games[0][0]);
  return games.map(([, a, b, x, y, home]) => ({
    a: state.get(a),
    b: state.get(b),
    goals: [x, y],
    home,
  }));
}
function summarize(games, archive) {
  const teams = Object.fromEntries(
    Object.keys(archive).map((t) => [t, { goals: 0, stage: "group" }]),
  );
  for (const { a, b, ft, et, pens, round } of games) {
    const [x, y] = et || ft;
    teams[a].goals += x;
    teams[b].goals += y;
    const stage = {
      "Round of 32": "roundof32",
      "Round of 16": "roundof16",
      "Quarter-final": "qf",
      "Semi-final": "sf",
    }[round];
    if (stage) teams[a].stage = teams[b].stage = stage;
    if (round === "Final") {
      const [u, v] = pens || et || ft;
      teams[u > v ? a : b].stage = "champion";
      teams[u > v ? b : a].stage = "runnerup";
    }
  }
  let hits = 0,
    error = 0;
  for (const [t, [goals, stage]] of Object.entries(archive)) {
    hits += Number(teams[t].stage === stage);
    error += (goals - teams[t].goals) ** 2;
  }
  return { teams, hits, rmse: Math.sqrt(error / 48) };
}
export function train() {
  const rows = read("history");
  const validation = ["2010", "2014", "2018"].flatMap((y) =>
    historical(rows, y),
  );
  const ranked = select(validation);
  const { model } = ranked[0];
  const reports = {};
  for (const [name, test] of Object.entries({
    Equal: (m) => !m.scale,
    Elo: (m) => m.scale && !m.rho && !m.form,
    Form: (m) => m.form && !m.rho,
    Corrected: (m) => m.rho,
  })) {
    reports[name] = ranked.find((r) => test(r.model));
  }
  const holdout = historical(rows, "2022");
  const cutoff = "2026-06-11";
  const { state, count, previous } = fit(rows, cutoff);
  const games = read("results"),
    archive = read("archive");
  const teams = Object.fromEntries(
    Object.keys(archive)
      .sort()
      .map((t) => [t, state.get(t)]),
  );
  const matches = games.map(({ a, b, ft }) => ({
    a: teams[a],
    b: teams[b],
    home: homeEdge(a, b),
    goals: ft,
  }));
  const evaluate = (m) => ({
    validation: score(m, validation),
    qatar: score(m, holdout),
    groups: score(m, matches.slice(0, 72)),
    cup: score(m, matches),
  });
  return {
    teams,
    count,
    previous,
    model,
    cutoff,
    reports,
    metrics: evaluate(model),
    baseline: evaluate(reports.Equal.model),
    archive,
    actual: summarize(games, archive),
    games,
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const study = train();
  writeFileSync(
    "web/study.json",
    JSON.stringify(study, (_, v) =>
      typeof v === "number" ? +v.toFixed(9) : v,
    ) + "\n",
  );
  console.log(study.model, study.count, study.actual.hits, study.actual.rmse);
  console.table(
    Object.entries(study.metrics).map(
      ([period, { cm, bins, ...measures }]) => ({
        period,
        ...measures,
        baseline: study.baseline[period].loss,
      }),
    ),
  );
  for (const [name, r] of Object.entries(study.reports))
    console.log(name, r.model, r.report.loss);
}
