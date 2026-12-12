# Shiftline

[Vercel](https://shiftline-mu.vercel.app/) · [GitHub Pages](https://tulasiram2005.github.io/shiftline/) · [Run history](https://github.com/tulasiram2005/shiftline/actions/workflows/check.yml) · [2012 risk experiment](REPLAY.md) · [Data sources](DATA.md)

Choose a three-hour window to observe activity across Washington's Capital Bikeshare network. Compare your preferred shift with a forecast of trip starts. Then check how past choices held up against a simple weekday rule.

The forecast estimates recorded starts between 06:00 and 22:00 Eastern. It cannot measure riders who found no bike, recommend staffing levels or infer the effect of deploying a team. Live station information is contextual. This independent research project has no operator affiliation.

## Try it

Select a date and compare any of 14 possible shifts. Dark bars with a peak bracket identify the model's busiest three hours. A second bracket marks the alternative. Expand the table for exact numbers. The first issued Sunday, Dec 13, 2026, favored 13:00–16:00 with 2,514 predicted starts. The 16:00–19:00 alternative had 409 fewer predicted starts. Both are estimates.

The earlier [risk lab](https://tulasiram2005.github.io/shiftline/replay.html) uses a separate UCI dataset. Its sensitivity slider shows when a forecast-based shift changes under tail risk. The risk setting failed to improve the older sample's average and worst-fifth gaps. The new outlook uses the point forecast.

## December 12, 2026 release

The historical comparison is **inconclusive**. Weekend coverage was 86.9% against a 90% target. A prospective test is underway. The [full retraining rehearsal](https://github.com/tulasiram2005/shiftline/actions/runs/48968003678) passed ingestion, evaluation, browser checks, ledger verification and publication.

24 official monthly archives from December 2024 through November 2026 contained 13,059,890 included trip records plus 1,672 starts outside their file month. We exclude cross-month starts to keep previous observations stable. These exclusions may undercount activity near month boundaries. The input count covers all hours. Only 16 hours a day enter the model.

| Historical evaluation | Value |
|---|---:|
| Scored days, May 10 through Nov 30, 2026 | 205 |
| Mean gap, model | 133.20 starts |
| Mean gap, eight matching weekdays | 144.13 starts |
| Mean hourly absolute error | 238.71 starts |
| Target 90% hourly range, observed coverage | 89.91% |
| Monday–Friday coverage, 146 days | 91.14% |
| Weekend coverage, 59 days | 86.86% |

Gap equals starts in the busiest observed window minus starts in the selected window. Ties choose the earliest. The baseline minus model difference averaged 10.93 starts. An approximate paired 95% interval of −9.31 to 31.84 includes zero. Circular block bootstrap resamples seven consecutive scored days, wrapping at the end, with 3,000 draws. Months are exploratory slices. Weather, outages and events are missing. Undercoverage on weekends matters when using the range.

[First release of the ledger](https://github.com/tulasiram2005/shiftline/commit/eaaf6d54559c91da8df7df246bdfeace64e1cfc5) contains 45 forecasts from Dec 13 through Jan 26, committed in Git with a December 12 issue date. Zero prospective outcomes were available on release day. The app reports prospective scores separately when monthly files arrive. The prospective horizon can be longer than in the historical test. Do not extrapolate retrospective results to the ledger.

## Data and model

1. Read the official archive listing over HTTPS. Check file size and record SHA-256, publication date, counts and exclusions. Reject changed source entries, missing months, duplicate IDs within files, incomplete hours or unexpected archive layouts. Read only ride IDs and timestamps in memory. Group to hourly counts in Python and query daily profiles in SQLite. Raw inputs stay outside the site.
2. Refit a histogram gradient boosting regressor each historical month on records published before the 10th. Predict from the 10th through the next 9th. Features include clock hour, weekday, observed US federal holidays, season harmonics and trend. No future observations or measured weather are used. The comparison averages the most recent eight available occurrences of each day of week. Rounding precedes selection.
3. Calibrate symmetric hourly bands using the first 89 rolling forecast days, Feb 10 through May 9, 2026. Use rank 81 out of 89 absolute errors for each hour. Clip the lower bound at zero. Coverage is empirical and relates to individual hours. It does not guarantee a three-hour total. Fixed calibration can drift.
4. For a new release, score existing entries when actuals arrive and append only previously unseen future dates through 45 days ahead. First-issued choices persist even if newer data would change them. Git history provides a review trail, without an independent time authority. The browser evaluates shift choices locally.
5. Fetch current open station reports from GBFS every five minutes while visible. Ignore reports older than 15 minutes. If unavailable, the forecast remains usable. Empty and full counts reflect reporting stations only. No GBFS history is used in evaluation.

## Run and verify

Use Python 3.11+, Chrome and Node 22. Serving the checked-in site requires only the first command.

```sh
python3 -m http.server 8819 --bind 127.0.0.1 --directory docs
```

In another terminal run the checks. The last two commands rebuild the outlook and verify the result. A rebuild requires the previous month's official file to have appeared. Use a private temporary cache and remove it before a clean reproduction.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install --only-binary=:all: -r requirements.txt
python3 -m unittest
node audit.mjs
node check.mjs
npm install --ignore-scripts --no-save playwright@1.66.0
node browser.cjs
OMP_NUM_THREADS=2 python3 mobility.py "$(mktemp -d)"
node check.mjs
```

See [Operations](OPERATIONS.md) for deployment, incident response and limitations.
