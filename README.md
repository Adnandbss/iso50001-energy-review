# ISO 50001 energy review — from a Power BI report to a single-file tool with agents

[![tests](https://github.com/Adnandbss/iso50001-energy-review/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/Adnandbss/iso50001-energy-review/actions/workflows/tests.yml)

Every push runs the bench and a headless-Chrome walkthrough of every page in light and dark at 1280 and 375 px: no console error, no external request, no horizontal overflow, named buttons and fields.

**Live demo: https://adnandbss.github.io/iso50001-energy-review/** — click *Try it with a fictitious site*. Nothing to install; in the default demo mode, no data leaves your browser unless you ask for degree days (city or coordinates and dates go to Open-Meteo, after consent).

An energy review dashboard for industrial sites, rebuilt from a Power BI report into **one HTML file with no dependencies and no server**. It reads the site's Excel workbook in the browser, recomputes the regression baselines, finds drifts, forecasts the coming months, and lets tool-using AI agents investigate drifts and draft the review — with every figure computed by the page, never by the model.

The interface is in French with an English toggle; the screenshots below use the English version.

<p align="center"><img src="docs/captures/accueil.png" alt="Landing page, dark theme: the promise, two calls to action and a preview where actual consumption leaves its baseline band, then the Get started block with the fictitious site and the file chooser" width="820"></p>

<p align="center"><img src="docs/captures/vue-ensemble-clair.png" alt="Overview page in the light theme: the headline decision with its action button, three key figures in one band, the question bar, greenhouse gas emissions, the costliest drifts and the gain if the top drift is fixed" width="820"></p>

## What it does

Open it, click **"Try it with a fictitious site"**, and a guided tour walks you through a made-up factory in about a minute.

| Page | What you get |
|---|---|
| Overview | One screen: how the site compares with its baseline, the three drifts that cost the most, the year-end landing, and what to do next |
| Meters and uses | Every tracked series in one table, grouped by energy: consumption, gap to baseline, model quality, data coverage and ongoing drift, one piece of information per column |
| Site, SEUs, variables, charts | Actual vs baseline per meter, error tunnel, gap in energy, € and CO₂e; each page opens with a one-sentence answer, methods folded under "How it is computed" |
| Drifts | One list of drift episodes ranked by stake without double counting. "Investigate" opens the agent's note in place: five read-only tools, a second agent reviewing in a separate conversation, every number checked against the tool results. Links open the drift's forecast, simulation or review, already set |
| Forecast | 3–12 month forecast with an 80 % band recalibrated on past errors, year-end landing in energy, € and CO₂e, and a rolling-origin backtest against a naive method |
| Simulator | "What if production rose 10 % and the winter were cold?" — replays the baseline models, flags extrapolation, accepts a scenario written in one sentence |
| Review | Agents draft the ISO 50001 review from computed facts; a deterministic check and a second agent before human sign-off and PDF export |
| Evaluation | A 26-question bench whose answers the page computes itself: reading, comparison, multi-step reasoning, and 7 traps where the right answer is "I cannot know". An agent can choose more questions after exploring the workbook: it gives a recipe of tool calls, never the answer nor the wording; the page writes the question from the recipe, runs it and computes the expected answer, so the two always match |
| Integration | Any CSV, TXT or Excel export, from 10-minute readings to monthly totals, dates in most notations and layouts (split over columns, as column headers, one sheet per month) → grouped by day when finer, profiled, columns mapped (rules or AI), optional degree days from Open-Meteo, baseline found by exhaustive search over the candidate variables and validated on unseen months, dashboard loaded. Data problems (stuck meter, meter reset, spike, negative value, missing readings) are listed with their dates and tracked: to handle, explained, fixed at the source |
| Outside hours | From readings finer than a day: share of consumption at night and on non-working days, base load, typical day, abnormal nights and weekends ranked by excess energy and cost. Working hours are inferred from the readings and can be corrected |

Around the pages: one AI settings panel (demo mode, Gemini or Claude, one consent screen listing exactly what each feature sends; the key never goes to persistent storage; on the hosted demo, a "hosted Gemini" mode needs no key at all), answers streamed as they arrive with a "working agent" indicator on every page, work kept per workbook in the browser with a project file to export and reopen, and an inline glossary for terms such as SEU, z-score or CUSUM.

### Carbon accounting (GHG Protocol)

Next to the single "upstream included" CO₂e factor used to value drifts, the Overview and the Review show Scope 1 (fuels burnt on site), Scope 2 location-based and Scope 2 market-based side by side. Factors come from ADEME's Base Carbone (open data, version V23.6), one per year and per post, each with its identifier, unit and reading date; Scope 2 counts power-plant combustion only, and upstream and grid losses are reported apart as Scope 3 category 3. The market-based figure follows the Scope 2 hierarchy (guarantees of origin, supplier factor, residual mix). No residual mix ships by default, because no readable web page publishes country values: without one, the page falls back on the grid average and says it understates. Country, GCV/NCV, guarantees, supplier factor and factors by year can be edited in "Cost and carbon: assumptions" and are kept per workbook (module `idee-17-carbone`). The tCO₂e shown next to the euros of a drift keep the single upstream-included valuation factor, like every other drift amount, and the page says they do not add up to Scopes 1 and 2.

## Results with a real model

Run on the sample workbook in `donnees/`, 26 November 2026, Gemini API:

- **Evaluation bench, `gemini-3.5-flash-lite`: 26 / 26** — 19 correct answers, 7 justified abstentions, 0 fabrications on the traps, 0 wrong abstentions.
- **Drift investigation, `gemini-4-hydrogen`:** full note in 4 turns and 13 tool calls; **100 / 100** numbers found in the tool results.
- What this shows: the tools return computed totals and explicit errors, and the model is told never to compute. That architecture makes a small, cheap model reliable. The bench does not yet separate models; open-ended tasks graded by a rubric would be the next step.

Details: [`recherche/4-resultats-ia-reelle.md`](recherche/4-resultats-ia-reelle.md).

## Tested on real meters

The forecast was put to the test on 51 real meters from 45 public buildings in Drammen, Norway (COFACTOR dataset, CC BY 4.0), through the page's own code: each building's file goes through the integration, then the backtest — see [`labo/RAPPORT.md`](labo/RAPPORT.md) (in French).

- **The page's own backtest was flattering:** it reused equations fitted on the whole history. It now refits the model at each origin on the data known at that date, and reproduces the strict protocol exactly: median error (WAPE) **20.0 %** at 6 months vs **22.9 %** for "same week last year", clearly better on 34 series out of 51 and clearly worse on one.
- **The "80 %" band only held 76.5 % of actuals.** It is now recalibrated by conformal prediction on the page's own past errors, using only forecasts whose actuals were known at each origin: **81.1 %**.
- **Two overview bugs found on real data and fixed:** one mis-scaled heat reading turned a −1.6 % gap into "+440 %", and a drift on a sub-meter was reported as "costing 0 Wh per month".
- What did not help: per-meter degree-day base, 3P/4P change-point models, raw error quantiles. A school-holiday calendar helped a little (−0.4 pt) but is country-specific and is not in the tool.
- **Drift detection, measured the same way:** synthetic increases injected into the same real series, detected by the page's own code. A sustained **+20 %** is flagged in **3 weeks** (median; 67 % of cases within 4 weeks), +10 % in 5 weeks, while +3–5 % is barely distinguishable from noise. Untouched series raise about **1.5 false alarms per year**, so the criteria set in advance are not met and the Drifts page shows no reliability claim — see [section 10](labo/RAPPORT.md#10-fiabilité-de-la-détection-des-dérives).
- **A foundation model as a benchmark.** Amazon's Chronos-3, untuned, on the same origins and lead times: given the weather of the known weeks, the `base` model reaches **18.4 %** median error at 6 months against 20.0 % for the page and does better on 44 series out of 51, with an 80 % band that holds 82.7 % of actuals. Without weather it does not beat the page beyond 3 months, and the gain sits in the first four weeks (14.9 % against 20.1 %): the page ignores how far the site has recently been from its own equation. The model weighs 947 MB and needs Python, so it stays a benchmark, not a part of the page. See [section 12](labo/RAPPORT.md#12-un-modèle-de-fondation-comme-repère--chronos-3-amazon) of the report.
- **A second check on a steel plant** (UCI dataset 851, one year of 15-minute data, CC BY 4.0) shows the limits of a calendar alone: with weekdays, Korean public holidays and Sundays as drivers, the daily forecast is off by 33.5 % at 7 days and 43.2 % at 6 months, no better than "same weekday last week", because the plant stops on days no calendar announces and its consumption fell through the year. One year of history leaves the page's own backtest only six late-December origins, and columns derived from consumption (CO2, reactive energy) would fake a 2 % error. One integration bug was fixed: a full year was flagged as "12 months, under a year". See [section 11](labo/RAPPORT.md#11-seconde-validation--une-aciérie-uci-2018) of the report.

## Try it

Open the [live demo](https://adnandbss.github.io/iso50001-energy-review/) (or `livrables/Tableau de bord revue énergétique - agents et prévision.html` locally) and click **Try it with a fictitious site**, or load `donnees/SER PBI générique - valeurs figées.xlsm`. Demo mode (no AI, no network) is the default. To use a real model, open **AI** at the bottom of the menu and paste a Gemini or Anthropic API key: it stays in the page's memory, and nothing is sent before an explicit consent that lists what leaves the machine.

A second copy of the same page runs at [iso50001-energy-review.vercel.app](https://iso50001-energy-review.vercel.app/). There, the AI settings offer one more mode, **Hosted Gemini (no key)**: the request goes to a small relay on the same site ([`relais/`](relais/)), which adds the site's key and forwards it to Google's Gemini API. The public page never contains a key. Demo mode stays the default, nothing is sent before consent, and the consent text says that the data goes through the site's relay with the site author's key, so nothing confidential should be sent in that mode. Everywhere else (local file, GitHub Pages) the mode is not offered and the page calls the provider directly with the key you type.

The visual direction ("Load curve": an ink-dark menu, a tinted light or ink background, one accent, Schibsted Grotesk and Spline Sans Mono) was drawn as mock-ups before any code: a landing page first, then the dashboard screens, following published SaaS design guides. The fonts are embedded in the file (SIL Open Font License 1.1), so the page still makes no network request. Chart colours did not change: a green first series next to the orange second one fails the colour-blindness check, so blue stays first. It replaced the earlier "Signal" and "Lumière" themes, the latter picked from [three mock-ups](https://adnandbss.github.io/iso50001-energy-review/maquettes-design.html). Screenshots in [`docs/captures/`](docs/captures/) show the landing page, the overview in light, dark and phone widths, the drifts queue with its detail panel, the meters table and the forecast; `node outillage/e2e/captures.mjs` retakes them from the shipped page.

## How it is built

```
livrables/            the shipped HTML files (Power BI replacement, agent prototype, current version)
donnees/              sample workbook and the corrected VBA macro of the original Excel model
moteur-original.js    the core script of the agent prototype, extracted for reading
idee-*/               one folder per module: module.js, module.css, test.js, NOTES.md
relais/               the hosted demo's Gemini relay: a Vercel function that keeps the site's key server-side
outillage/            assembler (prototype + modules + core patches → one HTML), headless test bench
recherche/            open datasets, weather and degree-day sources, energy prices and emission factors
labo/                 the forecast tested on 45 real buildings and one steel plant: scripts, summaries, report
CONTRAT.md            the contract every module follows (hooks, rules, tests)
```

```bash
outillage/tout-tester.sh .     # assemble everything and run every test suite (Node, no browser)
bash outillage/e2e/lancer.sh . # headless Chrome over the DevTools protocol: every page, light and dark, 1280 and 375 px (no dependency)
```

The test bench loads the real workbook into a minimal fake DOM and runs each module's tests in the page's own scope, one suite per module plus core and cohabitation suites: 2,786 checks across 22 suites, no network allowed. The relay has its own offline suite (`node relais/test.mjs`, 51 checks).

## Notes

- Baselines and drift rules come from the original Excel model; the page reproduces its calculation exactly (checked to 1e-9 on every series).
- Measurement & verification: each baseline gets CV(RMSE) and NMBE per ASHRAE Guideline 14 (monthly, compliant / not compliant), and savings and drift costs carry their uncertainty at 90 % (e.g. "€85.5k ± €4.8k (90%)") — see [`idee-16-mesure/NOTES.md`](idee-16-mesure/NOTES.md) (in French).
- The sample workbook is a generic template; file metadata has been cleared.
- Built with Claude Code (Anthropic) as a pair-programmer and as parallel sub-agents, each working on one module against a written contract (`CONTRAT.md`, `VAGUE1.md`, `VAGUE2.md`), on its own branch, merged after the full suite passed.
