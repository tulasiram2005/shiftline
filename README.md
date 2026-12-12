# Shiftline

[Open the interactive replay](https://tulasiram2005.github.io/shiftline/)

When should a single bike-share support team cover a three-hour shift in Washington, DC? Shiftline scores all 14 starts from 06:00 through 19:00. It uses rental volume as an activity proxy. It cannot infer lost trips, actual workload, redistribution needs or causal effects on service.

## Try a decision

Start on Friday, November 2, 2012. Before revealing outcomes, click **First change at 32%**. The forecast favors 16:00–19:00. Giving more weight to possible bad outcomes moves the shift one hour later. Reveal the counts. The later shift overlaps 1,534 rentals, 47 fewer than the best observed shift. Return to the peak to compare. This example illustrates a switch and was chosen after evaluation.

The contribution is an interactive sensitivity experiment. For every day it finds the first whole risk percentage at which a different shift wins, then lets you audit that switch against history. Demand prediction and scheduling are established fields. Related [bike repositioning research](https://doi.org/10.1016/j.ejtl.2024.100138) considers dispatching trucks. This experiment uses citywide activity and asks how robust a single time window is. No claim of worldwide priority.

## Pipeline

1. Verify the [UCI archive](DATA.md) by SHA-256 before opening hour.csv. Validate unique keys, hourly bounds, nonnegative totals and rider counts. Pivot 17,379 records onto a daily calendar. Keep missing hours missing.
2. At the start of each day use calendar variables, trend, hour, yesterday’s profile, the previous week and a trailing 14-day mean with at least five observations. No observed same-day weather, rider classes or target counts enter inference. Assume yesterday's counts are available.
3. Fit histogram gradient boosting on 511 complete days through May 2012. Freeze the model. Use 122 days in June–September to calibrate hourly absolute residuals separately by workday flag using rank ceil(0.9 × (n + 1)). The band is marginal per hour. Serial dependence and seasonality limit coverage guarantees.
4. Add each matching calibration day's entire signed error profile to the point forecast, clipping below zero. This keeps within-day errors together. For each window, average its gap to the scenario optimum over its worst ceil(20% × n) scenarios. This empirical tail score approximates CVaR.
5. Maximize (1 − weight) × predicted rentals − weight × tail score. Break ties toward earlier shifts. Pairwise score differences are linear so the initial winner cannot regain the lead once strictly displaced. Binary search locates the first change and exhaustive tests verify all dates.
6. Replay each complete day in October–December 2012 with updated lags and frozen parameters. October 29 and 30 lack full profiles. Excluding disruptions can bias results. Compare the training-average best shift and previous week's peak, filling missing weekly hours with the mean of up to eight prior matching weekdays.
7. Serve only static files from docs. Forecasts are precomputed. Shift optimization, filters and scoring run in the browser. Reveal hides outcomes visually, not cryptographically.

## Held-out results

Gap is the difference between the busiest realized three hours and the chosen shift, in rentals. Each strategy's worst fifth consists of its 18 largest gaps. These can occur on different dates.

| Strategy | Mean gap | Worst fifth | Optimal days / 90 |
|---|---:|---:|---:|
| Forecast peak | 52.97 | 225.5 | 49 |
| 50% risk | 55.76 | 237.0 | 49 |
| Previous week | 87.61 | 342.2 | 40 |
| Fixed | 210.80 | 693.1 | 33 |

The risk experiment changed 19 decisions and failed to improve either aggregate gap. The default is the forecast peak. The 50% setting raised mean workday gap from 44.78 to 53.03 and lowered it on 30 days off from 69.33 to 61.20. Subgroups and slider sweeps are exploratory. The interface default was selected after viewing results.

A paired circular block bootstrap with 10,000 draws and seven scored days per block gives approximate 95% percentile intervals for excess mean gap relative to peak. Weekly is +34.64 [−3.71, 90.80] and the blend is +2.79 [−7.03, 12.43]. Both include zero. Blocks bridge missing dates and wrap year-end. One quarter cannot establish generalization.

Hourly MAE is 106.87. The 90% target band covers 90.0% of 1,440 observations, 88.4% on workdays and 93.1% otherwise. Coverage alone says little about interval width. Before operational use, obtain current data and staff workload labels, evaluate across seasons and disruptions, monitor missingness and coverage drift, and validate with operators.

## Reproduce

Use Python 3.11, Node 22 and Chrome. Run from the repository root.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements.txt
OMP_NUM_THREADS=2 python3 train.py
python3 -m unittest
python3 uncertainty.py
node audit.mjs
python3 -m http.server 8819 --bind 127.0.0.1 --directory docs
```

In another terminal run `npm install --ignore-scripts --no-save playwright@1.66.0` and `node browser.cjs`. Pass the public URL as the first argument to test production. To rebuild offline after dependency installation, pass a local copy of the pinned UCI zip to train.py. Review any changes to docs/data.json before publishing. Direct dependencies are pinned. Transitive packages and platform arithmetic may vary.

## Release and security

GitHub Pages publishes main /docs automatically. Replay checks run separately on push and pull request. A failing check does not block a direct push. Test locally first, inspect CI, then verify production. Revert the relevant commit with git revert and push to roll back. This is a historical research tool with no live ingestion or service guarantees.

- No secrets, customer records, cookies, telemetry, remote scripts, paid model calls or write endpoints are needed. Pages and Git history are public. Keep raw files and environment variables out of commits.
- Render data with textContent and restrict resources with a same-origin CSP. The host controls response headers. The page does not enforce frame restrictions. Avoid introducing authentication or sensitive actions here.
- Accept only the fixed archive digest. Inspect schema changes and provenance before changing it. Never execute untrusted serialized models. Review generated code, dependency updates and workflow permissions manually.
- CI uses a read-only token, no persisted checkout credentials and a standard public runner. Keep untrusted pull requests away from secrets. Do not add paid runners or billing-backed integrations.
- If a credential leaks, revoke it immediately, review access logs and coordinate history cleanup. Removing the current file alone is insufficient.
