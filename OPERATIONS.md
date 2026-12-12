# Shiftline operations

## Deployment decision

Use [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) and [standard GitHub-hosted Linux runners](https://docs.github.com/en/actions/how-tos/write-workflows/choose-where-workflows-run/choose-the-runner-for-a-job) for this public research repository. The app needs a static host and periodic compute. There is no inference server, hosted database, paid fallback, new vendor account or API key.

| Option | Decision for this workload |
|---|---|
| GitHub Pages + Actions | Active. Co-locate versioned forecasts, source, tests, retraining and releases. |
| Vercel Hobby | [Public mirror](https://shiftline-mu.vercel.app/) with response headers and Git-based updates. |
| Netlify or Cloudflare Pages | Alternatives if we need configurable response headers or deploy previews. Publish only docs after the tests. Preserve relative URLs and JSON and module MIME types. |
| Supabase | Consider only if operators need private saved decisions, authentication and row-level access controls. |
| Render or Railway | Consider for a future authenticated service with on-demand inference. This model forecasts in batches. |

The Vercel Hobby mirror uses the linked Shiftline repository with docs as its static root. Git pushes to main can publish there independently of the Pages verification workflow. Use Pages as the gated release and check both hosts after changes. Before any migration, recheck current free allowances and hard spending limits. Reject plans requiring payment, auto-billing or a temporary credit. Keep the validated Pages version until the replacement passes parity tests.

## Release procedure

The [workflow](.github/workflows/check.yml) validates Python logic, both archives and Chrome interactions at 320, 390 and 1280 pixels. Pull requests run checks without publication. Main publishes a validated Pages artifact. Set the Pages source to GitHub Actions. Avoid publishing straight from a branch, which would bypass validation.

At 13:27 UTC on the 10th and 15th, Actions requests a clean historical rebuild. The second date allows for late files. GitHub schedules can run late and [may pause after 60 days of repository inactivity](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows). Check the run history each month. To recover, select **Validate and publish Shiftline → Run workflow → main** after the missing file is available. Check the status of verify, ledger and publish. A failed job leaves the last successful release in service. The UI warns after 35 days or when no future dates remain. It does not receive instant CI failure notifications.

The job uses the current Washington date, writes only future dates, and keeps earlier issued profiles. Repeated runs can extend the horizon. For manual runs avoid crossing midnight Eastern. Data revision or a changed publication date stops the build for review. Compare the source manifest, audit inclusion rules and reproduce in a clean cache before accepting revisions. Preserve original issue records and document any correction. The manifest pins existing archives after first retrieval. It does not authenticate the first download independently.

Monitor coverage and gap by month and subgroup. If weekend coverage remains low, evaluate new calibration on future unseen data before replacing the fixed band. Never retrospectively substitute a weather observation for a forecast. The live station feed has no role in the model. A stale or unavailable feed should leave the historical analysis and forecast usable.

## Security and recovery

- The site and Git history are public. Keep credentials, raw files, temporary caches and private operator data outside the repository. Never use credential-bearing URLs. Rotate a leaked key immediately and review logs.
- No dynamic HTML from feeds. A same-origin content policy permits network calls only to the site and the designated GBFS host. The external feed receives normal browser requests. No cookies or referrer are sent by the app. Host-managed HTTP headers limit frame protection. Never add privileged actions here.
- Inspect generated code and dependencies, including transitive updates. Direct versions and action commits are fixed. Transitive dependencies and runner images can change. No untrusted models are deserialized. Ingestion caps download and decompression sizes and reads ZIP members directly.
- Jobs separate read-only verification, ledger write and Pages deployment. The write job takes only outlook.json from the tested artifact. No persistent hosting keys. Avoid granting write permissions to pull requests. Protect the main branch from rewriting where available. Git records are reviewable, not immutable.
- For a code rollback, revert the offending change on main, preserving the forecast ledger, and run checks. Confirm the public title, current issue date, station status or fallback, and replay. If publication fails after a ledger commit, rerun the workflow and reconcile the published archive with main. Git issue date alone cannot demonstrate when a visitor first saw the forecast.
