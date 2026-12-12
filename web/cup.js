import { predict, poisson } from "./model.js";
export const groups = "ABCDEFGHIJKL".split("");
const eligibility = {
  E: "ABCDF",
  I: "CDFGH",
  A: "CEFHI",
  L: "EHIJK",
  D: "BEFIJ",
  G: "AEHIJ",
  B: "EFGIJ",
  K: "DEIJL",
};
const opening =
  "A2 B2 E1 E3 F1 C2 C1 F2 I1 I3 E2 I2 A1 A3 L1 L3 D1 D3 G1 G3 K2 L2 H1 J2 B1 B3 J1 H2 K1 K3 D2 G2".split(
    " ",
  );
export const feeds = [
  [74, 77],
  [73, 75],
  [76, 78],
  [79, 80],
  [83, 84],
  [81, 82],
  [86, 88],
  [85, 87],
  [89, 90],
  [93, 94],
  [91, 92],
  [95, 96],
  [97, 98],
  [99, 100],
];
const cache = new Map();
// A feasible assignment of the eight best third-place teams, independent of actual qualifiers.
export function assignThird(groups) {
  const key = [...groups].sort().join("");
  if (cache.has(key)) return cache.get(key);
  function match(slots, remaining) {
    if (!slots.length) return {};
    const [slot, ...others] = slots;
    for (const g of eligibility[slot]) {
      if (!remaining.includes(g)) continue;
      const next = match(others, remaining.replace(g, ""));
      if (next) return { ...next, [slot + "3"]: g };
    }
  }
  const result = match(Object.keys(eligibility), key);
  if (!result) throw Error("Cannot allocate third places");
  cache.set(key, result);
  return result;
}
export function randomStream(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
function sample(p, r) {
  for (let i = 0; i < p.length; i++) {
    r -= p[i];
    if (r <= 0) return i;
  }
  return p.length - 1;
}
export function simulate(
  { teams, model, games },
  trials,
  seed,
  focus = "",
  bonus = 0,
) {
  const random = randomStream(seed);
  const clubs = Object.fromEntries(
    Object.entries(teams).map(([t, v]) => [
      t,
      { ...v, elo: v.elo + (focus === t ? bonus : 0) },
    ]),
  );
  const count = Object.fromEntries(
    Object.keys(teams).map((t) => [t, [0, 0, 0, 0, 0, 0]]),
  );
  const fixtures = groups.map((g) =>
    games.filter((m) => m.group === g).map(({ a, b }) => [a, b]),
  );
  const memo = new Map();
  function play(a, b, knockout = false) {
    const key = a + "/" + b;
    if (!memo.has(key)) {
      const { x, y } = predict(clubs[a], clubs[b], model);
      memo.set(key, [poisson(x), poisson(y), poisson(x / 3), poisson(y / 3)]);
    }
    const [px, py, ex, ey] = memo.get(key);
    let x = sample(px, random()),
      y = sample(py, random());
    if (!knockout) return [x, y];
    const tie = x === y;
    if (tie) {
      x += sample(ex, random());
      y += sample(ey, random());
    }
    const winner = x === y ? (random() < 0.5 ? a : b) : x > y ? a : b;
    return { a, b, x, y, winner, tie };
  }
  const order = (a, b) =>
    b.points - a.points ||
    b.diff - a.diff ||
    b.goals - a.goals ||
    b.lot - a.lot;
  let bracket;
  for (let run = 0; run < trials; run++) {
    const slots = {},
      third = [];
    for (const [i, matches] of fixtures.entries()) {
      const g = groups[i],
        table = {};
      for (const [a, b] of matches) {
        const [x, y] = play(a, b);
        for (const [t, s, c] of [
          [a, x, y],
          [b, y, x],
        ]) {
          const row = (table[t] ??= {
            t,
            g,
            points: 0,
            diff: 0,
            goals: 0,
            lot: random(),
          });
          row.points += s > c ? 3 : s === c ? 1 : 0;
          row.goals += s;
          row.diff += s - c;
        }
      }
      const ranked = Object.values(table).sort(order);
      slots[g + "1"] = ranked[0].t;
      slots[g + "2"] = ranked[1].t;
      third.push(ranked[2]);
    }
    const best = third.sort(order).slice(0, 8);
    const routing = assignThird(best.map((r) => r.g));
    for (const [slot, g] of Object.entries(routing))
      slots[slot] = best.find((r) => r.g === g).t;
    bracket = {};
    function duel(n, a, b) {
      const round = n <= 88 ? 0 : n <= 96 ? 1 : n <= 100 ? 2 : n <= 102 ? 3 : 4;
      count[a][round]++;
      count[b][round]++;
      bracket[n] = play(a, b, true);
    }
    for (let i = 0; i < 32; i += 2)
      duel(73 + i / 2, slots[opening[i]], slots[opening[i + 1]]);
    feeds.forEach(([a, b], i) =>
      duel(89 + i, bracket[a].winner, bracket[b].winner),
    );
    duel(104, bracket[101].winner, bracket[102].winner);
    count[bracket[104].winner][5]++;
  }
  return { count, bracket, trials, seed };
}
