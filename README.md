<img src="docs/visuals/logo.svg" width="330" alt="Touchline Fold">

# What could the ratings have told us before kickoff?

Touchline Fold is a retrospective study of the 2026 men's World Cup. Compare two teams at a neutral venue, change the home advantage or replay the 48-team field. Then check where the model was wrong.

[Open the study](https://mustafa-elsherif.github.io/touchlinefold/) · [Phone view](assets/phone.png) · [Downloads](https://github.com/Mustafa-elsherif/touchlinefold/releases)

![Spain and Argentina comparison with match probabilities, form and actual final result](assets/match.png)

## Three dates that matter

- **10 June 2026** is the last match date admitted to the reconstructed ratings. No World Cup 2026 scores enter the fit.
- **20 June 2026** is the Git timestamp of the [original competition submission](research/submission_final.csv). The tournament had started. The file names France as champion and Argentina as runner-up. It matches 18 of 48 stages and has a goal-total RMSE of 4.23 across teams. There is no verified pre-kickoff timestamp for it.
- **12 December 2026** is the reconstruction date. The new probabilities describe a model built in hindsight using dated historical results. The actual knockout pairings were unknown before the event. Spain beat Argentina 1–0 after extra time in the [official results](https://www.fifa.com/en/tournaments/mens/worldcup/2026/articles/knockout-stage-match-schedule-bracket). For the regulation-time model, that fixture counts as a draw.

The early random forest study compared tree ensembles on tournament totals and stages. Same-edition confederation goal averages included the targets, and cross-validation could train on later years. Its notebook scores cannot establish prospective performance. The preserved submission and [historical research data](data/README.md) keep the original question auditable.

## Predicting one match

Pick a side by selecting the name below its shirt. Change the venue to give either side the home adjustment. Compare the five likeliest scores with the probability of any win, draw or defeat. The five scores cover only part of the distribution.

<img src="docs/visuals/inference.svg" width="440" alt="Team ratings and residual form set two Poisson means. The joint score grid yields three regulation outcome probabilities.">

## Testing the model through time

Ratings update sequentially. Each edition starts from a frozen state. We compared 39 specifications using 144 group matches in 2010, 2014 and 2018. Equal strengths gave 1.071 log loss, Elo alone 0.987, Elo with scoring and conceding residuals 0.9677, and the best Dixon–Coles correction 0.9684. We retained independent Poisson goals with Elo and form. A score distribution supports group goal differences and hypothetical knockout fixtures with one model.

<img src="docs/visuals/workflow.svg" width="440" alt="Update ratings, freeze before each tournament, select on three editions, then test on 2022 groups and the 2026 competition.">

| Sample | Games | Accuracy | Macro F1 | Log loss | Brier | Goal MAE | Calibration error |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2010–18 groups, selection | 144 | 58.3% | .438 | .968 | .574 | .913 | 6.1% |
| 2022 groups | 48 | 47.9% | .356 | 1.076 | .630 | 1.031 | 16.5% |
| 2026 groups | 72 | 58.3% | .452 | .923 | .548 | .963 | 7.4% |
| 2026 all, including groups | 104 | 60.6% | .470 | .917 | .543 | .932 | 7.1% |

<img src="docs/visuals/evaluation.svg" width="440" alt="Model log loss was lower than the equal-strength baseline in selection and 2026, but higher on 2022 groups.">

The model lost to equal strengths on the 2022 groups. It never ranked a draw first in 2026, missing 29 draws. In the ten fixtures with at least 80% top confidence it averaged 84.5% and hit seven. The five-bin calibration check is descriptive. No post-hoc calibration or squad inputs are used. [Methods, data hashes and definitions](research/README.md) · [Machine-readable results](web/study.json)

## Replay the tournament

Run seed 2026 with unchanged ratings. Spain wins 1,036 of 5,000 simulated cups (20.72%, Monte Carlo standard error 0.57 percentage points). Adjust one team's Elo and repeat. The displayed bracket is the last simulated trial. The results view separately lists the actual matches, including the bronze game.

<img src="docs/visuals/tournament.svg" width="440" alt="Seventy-two group matches qualify 32 teams. Each trial then plays 31 knockout matches for one title.">

The simulator uses neutral venues, fixed team strengths, simplified group ties and a feasible third-place pairing. Official pairings can differ. A fair coin resolves penalty shootouts. Simulation noise excludes model uncertainty.

## Architecture and local use

<img src="docs/visuals/architecture.svg" width="440" alt="Python validates sources, Node estimates ratings, and GitHub Pages serves static files to a browser and a local simulation worker.">

Use Node.js 24 or newer and Python 3.12. Run in a project checkout.

```sh
npm ci --ignore-scripts
npm run check
npm test
npm run build
python -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:4173/. Run `npm run browser` separately. It starts its own local server and uses Edge on Windows. On Linux install Chromium first with `npx playwright install --with-deps chromium`. Set `APP_URL` to test an existing deployment. Use `node research/train.js` to reproduce the study offline before rebuilding. Only source acquisition requires network access once tools are installed.

[GitHub Actions](.github/workflows/site.yml) checks formatting, reproducibility, probabilities, bracket conservation, keyboard interaction, five widths, retry behavior and automated accessibility before publishing `dist` from main to GitHub Pages. No runtime packages, inference server, cookies or user keys. Scenario choices stay in the browser. The host receives static requests.

## Credits

Maintained by [Mustafa ElSherif](https://github.com/Mustafa-elsherif). [MIT](LICENSE) covers original software. [International results](https://github.com/martj42/international_results) and [OpenFootball](https://github.com/openfootball/worldcup.json) supply the CC0 match sources. See [data attribution](data/README.md) for Joshua C. Fjelstul's original collection and its separate CC BY-SA terms. Independent project without tournament affiliation.
