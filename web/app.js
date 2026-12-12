import { predict } from "./model.js";
import { groups, feeds } from "./cup.js";
const $ = (id) => document.getElementById(id),
  main = $("content");
const pct = (n) => (n * 100).toFixed(1) + "%";
let data, names, worker, lastRun;
let a = "Spain",
  b = "Argentina",
  home = 0,
  group = "Final";
const stages = {
  group: "Group",
  roundof32: "Last 32",
  roundof16: "Last 16",
  qf: "Quarter-final",
  sf: "Semi-final",
  runnerup: "Runner-up",
  champion: "Champion",
};
const options = (values, pick, skip) =>
  values
    .map(
      (v) =>
        `<option ${v === pick ? "selected" : ""} ${v === skip ? "disabled" : ""}>${v}</option>`,
    )
    .join("");
const head = (title, desc) =>
  `<div class="intro"><h1>${title}</h1><p>${desc}</p></div>`;
function shirt(t) {
  const sets = [
    [
      "#c53032",
      "#fff",
      "Canada Morocco Portugal Switzerland Turkey South Korea Denmark Tunisia Austria Norway Belgium Egypt Iran USA",
    ],
    [
      "#15603d",
      "#fff",
      "Saudi Arabia Mexico Algeria Iraq South Africa Senegal",
    ],
    ["#f4be24", "#174890", "Colombia Australia Ecuador Sweden Brazil Ghana"],
    [
      "#194a9e",
      "#fff",
      "France Japan Scotland DR Congo Cape Verde Curaçao Haiti Uzbekistan",
    ],
    ["#ed672b", "#182d44", "Netherlands Ivory Coast"],
    [
      "#f9f9f5",
      "#1c3154",
      "England Germany New Zealand United States Paraguay Bosnia and Herzegovina Qatar Jordan Czech Republic Croatia Panama",
    ],
    ["#a4dafa", "#153469", "Uruguay Argentina"],
    ["#b4182c", "#ffda50", "Spain"],
  ];
  const [c, d] = sets.find((r) => r[2].includes(t)) || ["#fff", "#19302d"];
  const stripes = ["Argentina", "Paraguay"].includes(t);
  return `<svg aria-hidden="true" viewBox="0 0 140 126" class="kit"><path fill="${c}" stroke="#142d29" stroke-width="2" d="M47 7 22 17 3 49 26 62 36 48 33 116Q70 123 107 116L104 48 114 62 137 49 118 17 93 7Q70 16 47 7Z"/>
 ${stripes ? '<path fill="white" d="M45 11h10v106H45zm20 4h10v103H65zm20-4h10v106H85z"/>' : ""}
 <path stroke="${d}" stroke-width="6" d="m8 44 21 12m82 0 21-12M48 8q22 29 44 0" fill="none"/>
 <path fill="#112720" opacity=".15" d="m36 47 2-20 9 84 59-8 1 13-74 1zM105 45l-4-17-4 54z"/>
 <path stroke="${d}" stroke-width="3" d="M82 38h12m-12 5h12"/></svg>`;
}
function compare() {
  const { teams, model } = data;
  const p = predict(teams[a], teams[b], model, home);
  const labels = [a, "Draw", b];
  const team = (t, id, skip) =>
    `<div class="side">${shirt(t)}<div class="pick"><span aria-hidden="true">${t} ﹀</span><select aria-label="${id === "one" ? "First" : "Second"} team" id="${id}">${options(names, t, skip)}</select></div></div>`;
  const row = (x, title, y) =>
    `<div class="stat"><strong>${x}</strong><span>${title}</span><strong>${y}</strong></div>`;
  const ties = data.games.filter(
    (g) => [g.a, g.b].includes(a) && [g.a, g.b].includes(b),
  );
  const form = (t) =>
    teams[t].form.map((v) => `<span class="form ${v}">${v}</span>`).join("");
  const scores = p.grid
    .flatMap((r, i) => r.map((v, j) => ({ v, i, j })))
    .sort((x, y) => y.v - x.v)
    .slice(0, 5);
  main.innerHTML =
    head("Matchup", "Reconstruction · Team ratings frozen on 10 June 2026") +
    `
 <section class="board"><div class="pitch"><div class="centre"></div>${team(a, "one", b)}<button id="swap" aria-label="Swap teams">⇄</button>${team(b, "two", a)}</div>
 <div class="settings"><label for="venue">Venue</label><select id="venue"><option value="0">Neutral ground</option><option value="1">First team at home</option><option value="-1">Second team at home</option></select></div></section>
 <section aria-label="Regulation probabilities" aria-live="polite" class="odds"><div class="labels">${labels.map((t, i) => `<div>${t}<b>${pct(p.probabilities[i])}</b></div>`).join("")}</div><div class="bar">${p.probabilities.map((v) => `<i style="width:${100 * v}%"></i>`).join("")}</div>
 <small>90 minutes · Draw includes matches that go to extra time</small></section>
 <div class="columns"><section><h2>Team sheet</h2>
 ${row(p.x.toFixed(2), "Mean goals", p.y.toFixed(2))}${row(Math.round(teams[a].elo), "Elo rating", Math.round(teams[b].elo))}${row(form(a), "Last five", form(b))}<p>Most recent result on the right. W is a win, D a draw and L a loss.</p></section>
 <section><h2>Likely scores</h2>${scores.map(({ i, j, v }) => `<div class="line"><b>${i} – ${j}</b><meter aria-label="Chance of ${i} to ${j}" min="0" max="1" value="${v}"></meter>${pct(v)}</div>`).join("")}</section></div>
 <section><h2>Actual 2026 meetings</h2>${ties.map(scoreRow).join("") || "<p>These teams did not meet in this tournament.</p>"}</section>`;
  $("venue").value = String(home);
  function refresh(id) {
    compare();
    $(id).focus({ preventScroll: true });
  }
  $("one").onchange = (e) => {
    a = e.target.value;
    refresh("one");
  };
  $("two").onchange = (e) => {
    b = e.target.value;
    refresh("two");
  };
  $("swap").onclick = () => {
    [a, b] = [b, a];
    home = -home;
    refresh("swap");
  };
  $("venue").onchange = (e) => {
    home = +e.target.value;
    refresh("venue");
  };
}
function scoreRow({ a, b, round, date, ft, et, pens, group }) {
  const end = et || ft;
  return `<div class="result"><small>${date.slice(8)} ${date.slice(5, 7) === "06" ? "Jun" : "Jul"} · ${group ? "Group " + group : round}</small><div><b>${a}</b><strong>${end.join(" – ")}</strong><b>${b}</b></div>${et ? `<small>After extra time · 90 min ${ft.join("–")}${pens ? " · Pens " + pens.join("–") : ""}</small>` : ""}</div>`;
}
function results() {
  const rounds = [
    ...groups.map((g) => "Group " + g),
    ...new Set(data.games.filter((g) => !g.group).map((g) => g.round)),
    "All 104 matches",
  ];
  const games = data.games
    .filter(
      (g) =>
        group === "All 104 matches" ||
        group === (g.group ? "Group " + g.group : g.round),
    )
    .sort((x, y) => x.date.localeCompare(y.date));
  main.innerHTML =
    head("Results", "Actual matches · 11 June – 19 July 2026") +
    `<label>Stage <select id="stage">${options(rounds, group)}</select></label><div class="results">${games.map(scoreRow).join("")}</div><h2>Original submission vs actual finish</h2><p>Committed on 20 June, after kickoff. Matched ${data.actual.hits} of 48 stages. Goal RMSE ${data.actual.rmse.toFixed(2)}. Totals include extra time and exclude shootouts.</p>
 <table><thead><tr><th>Team</th><th>June estimate</th><th>Actual</th></tr></thead><tbody>${names
   .map((t) => {
     const [x, stage] = data.archive[t],
       r = data.actual.teams[t];
     return `<tr><th>${t}</th><td>${x.toFixed(2)}<br>${stages[stage]}</td><td>${r.goals}<br>${stages[r.stage]}</td></tr>`;
   })
   .join("")}</tbody></table>`;
  $("stage").onchange = (e) => {
    group = e.target.value;
    results();
    $("stage").focus({ preventScroll: true });
  };
}
function model() {
  const m = data.metrics.cup;
  main.innerHTML =
    head("Model record", "Retrospective · Reconstructed 12 December 2026") +
    `
 <p>We rebuilt team strength from ${data.count.toLocaleString("en-US")} internationals since 1990. Before each opener, we froze Elo ratings and recent scoring and defensive form. A Poisson model translates these into score probabilities. We chose settings by log loss on 2010–18 groups.</p>
 <h2>How well did it travel?</h2>
 <p>Lower log loss is better. The equal-strength baseline beat the model in the 2022 groups. The 2026 matchups include the actual knockout pairings.</p>
 <table><thead><tr><th>Sample</th><th>Games</th><th>Model</th><th>Baseline</th></tr></thead><tbody>${Object.entries(
   data.metrics,
 )
   .map(
     ([key, r], i) =>
       `<tr><th>${["2010–18 groups", "2022 groups", "2026 groups", "2026 all"][i]}</th><td>${r.n}</td><td>${r.loss.toFixed(3)}</td><td>${data.baseline[key].loss.toFixed(3)}</td></tr>`,
   )
   .join("")}</tbody></table>
 <div class="columns"><section><h2>2026 · 90 minutes</h2>${[
   ["Accuracy", pct(m.accuracy)],
   ["Macro F1", m.macro.toFixed(3)],
   ["Brier score", m.brier.toFixed(3)],
   ["Goal MAE per team", m.mae.toFixed(3)],
   ["Calibration error", pct(m.ece)],
 ]
   .map(([k, v]) => `<div class="metric">${k}<b>${v}</b></div>`)
   .join("")}</section>
 <section><h2>Top pick calibration</h2><table><thead><tr><th>Count</th><th>Mean chance</th><th>Hit rate</th></tr></thead><tbody>${m.bins
   .filter((r) => r.n)
   .map(
     (r) =>
       `<tr><td>${r.n}</td><td>${pct(r.p / r.n)}</td><td>${pct(r.hits / r.n)}</td></tr>`,
   )
   .join("")}</tbody></table></section></div>
 <h2>Where it misses</h2><p>Draws were never the most probable outcome, yet 29 matches finished level after 90 minutes. The model ignores injuries, squads and tactical changes. Some confidence bands contain very few matches. Historical source corrections can postdate the cutoff.</p>`;
}
function showRun() {
  const { count, trials, seed, bracket, focus, bonus } = lastRun;
  const sorted = Object.entries(count).sort(
    (a, b) => b[1][5] - a[1][5] || b[1][4] - a[1][4],
  );
  const rounds = [
    "Last 32",
    "Last 16",
    "Quarter-finals",
    "Semi-finals",
    "Final",
    "Title",
  ];
  const listing = () => {
    const k = rounds.indexOf($("measure").value);
    $("odds").innerHTML = sorted
      .slice()
      .sort((a, b) => b[1][k] - a[1][k])
      .map(
        ([team, v]) =>
          `<div class="line ${team === focus ? "selected" : ""}"><b>${team}</b><meter min="0" max="1" aria-label="${team}" value="${v[k] / trials}"></meter><span>${v[k] > 0 && v[k] / trials < 0.001 ? "&lt;0.1%" : pct(v[k] / trials)}</span></div>`,
      )
      .join("");
  };
  const top = sorted[0],
    chance = top[1][5] / trials;
  $("report").innerHTML =
    `<h2>${trials.toLocaleString("en-US")} simulations · Seed ${seed}</h2><p>${bonus ? focus + " " + (bonus > 0 ? "+" : "") + bonus + " Elo" : "Unchanged ratings"}. ${top[0]} won ${top[1][5]} titles (${pct(chance)}). Simulation standard error for that share is ${(100 * Math.sqrt((chance * (1 - chance)) / trials)).toFixed(2)} percentage points. This excludes uncertainty in team strength and model assumptions.</p>
 <details><summary>Final simulated bracket</summary><p>Last trial only. The winner advances to the indicated match. ET includes extra time. Penalty wins use a coin toss.</p>
 ${[73, 89, 97, 101, 104]
   .map(
     (n, i) =>
       `<h3>${rounds[i]}</h3><div class="results">${Object.entries(bracket)
         .filter(([num]) => num >= n && num < n + 16 / 2 ** i)
         .map(([num, m]) => {
           const dest = feeds.findIndex((r) => r.includes(+num));
           return `<div class="result"><small>M${num} → ${dest >= 0 ? "M" + (89 + dest) : num === "104" ? "Champion" : "M104"}</small><div><b>${m.a}</b><strong>${m.x} – ${m.y}</strong><b>${m.b}</b></div><small>${m.winner} win${m.tie ? (m.x === m.y ? " on penalties" : " after ET") : ""}</small></div>`;
         })
         .join("")}</div>`,
   )
   .join("")}</details>
 <label>Chance to reach <select id="measure">${options(rounds, "Title")}</select></label><div id="odds"></div>`;
  $("measure").onchange = listing;
  listing();
}
function cup() {
  main.innerHTML =
    head(
      "Tournament simulator",
      "Hypothetical · 48 teams, 12 groups, one champion",
    ) +
    `
 <p>Test the frozen ratings or change one team’s strength. Each replay starts from the original group fixtures on neutral ground.</p>
 <form><label>Team<select id="focus">${options(names, lastRun?.focus || a)}</select></label><label>Elo adjustment<select id="bonus">${options(["0", "+50", "+100", "-50", "-100"], String(lastRun?.bonus || 0).replace(/^[1-9]/, "+$&"))}</select></label><label>Seed<input id="seed" type="number" required min="1" max="999999" value="${lastRun?.seed || 2026}"></label><button id="run">Run 5,000 cups</button></form>
 <p>Top two and eight best thirds advance. Points, goal difference, goals and lots break ties. Third-place pairings use eligible opponents and may differ from the official allocation.</p>
 <div id="status" role="status"></div><section id="report"></section>`;
  if (lastRun) showRun();
  main.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const seed = +$("seed").value,
      focus = $("focus").value,
      bonus = +$("bonus").value;
    $("run").disabled = true;
    $("status").textContent = "Playing 5,000 tournaments…";
    function finish(text) {
      $("status").textContent = text;
      $("run").disabled = false;
      worker?.terminate();
    }
    try {
      worker = new Worker(new URL("./worker.js", import.meta.url), {
        type: "module",
      });
      worker.onerror = () => finish("Simulation failed. Try again.");
      worker.onmessage = ({ data }) => {
        lastRun = { ...data, focus, bonus };
        finish("Simulation complete.");
        showRun();
      };
      worker.postMessage([data, 5000, seed, focus, bonus]);
    } catch {
      finish("Worker unavailable. Check browser permissions and retry.");
    }
  };
}
function render() {
  worker?.terminate();
  const page = location.hash.slice(1);
  const key = ["scores", "study", "cup"].includes(page) ? page : "match";
  for (const link of $("nav").children)
    if (link.hash === "#" + key) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  ({ match: compare, cup, scores: results, study: model })[key]();
  document.title = main.querySelector("h1").textContent + " · Touchline Fold";
  window.scrollTo(0, 0);
}
async function init() {
  try {
    const res = await fetch("./study.json");
    if (!res.ok) throw Error();
    data = await res.json();
    names = Object.keys(data.teams);
    render();
    window.onhashchange = () => {
      render();
      main.focus({ preventScroll: true });
    };
  } catch {
    main.innerHTML =
      '<p role="alert">Match archive unavailable.</p><button id="retry">Try again</button>';
    $("retry").onclick = init;
  }
}
init();
