"""Build Shiftline's immutable historical forecast archive."""
import hashlib
import io
import json
import sys
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor

URL = "https://archive.ics.uci.edu/static/public/275/bike+sharing+dataset.zip"
SHA = "b70182d0d0508e9abbb79306ce5c0cec34869000f8220175ac83d11dbe845401"
HOURS = list(range(6, 22))


def load(path=None):
    raw = Path(path).read_bytes() if path else urllib.request.urlopen(URL, timeout=30).read(5000000)
    if hashlib.sha256(raw).hexdigest() != SHA:
        raise ValueError("Unknown source version")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        df = pd.read_csv(z.open("hour.csv"), parse_dates=["dteday"])
    if df.duplicated(["dteday", "hr"]).any() or not (
        df.cnt.eq(df.casual + df.registered) & df.cnt.ge(0) & df.hr.between(0, 23)
    ).all():
        raise ValueError("Invalid rental observations")
    return df


def features(df):
    y = df.pivot(index="dteday", columns="hr", values="cnt")[HOURS].asfreq("D")
    x = df.groupby("dteday")[["workingday", "holiday"]].first().reindex(y.index)
    x["weekday"] = x.index.weekday
    x["month"] = x.index.month
    x["trend"] = np.arange(len(x))
    past = y.shift(1)
    for name, values in [("yesterday", past), ("week", y.shift(7)),
                         ("mean", past.rolling(14, min_periods=5).mean())]:
        x = x.join(values.add_prefix(name))
    # Preserve incomplete days in the calendar before computing any lag.
    return x, y


def matrix(x):
    return np.column_stack([np.repeat(x.values, len(HOURS), axis=0),
                            np.tile(HOURS, len(x))])


def windows(a):
    return np.lib.stride_tricks.sliding_window_view(a, 3, axis=-1).sum(-1)


def build(df):
    x, y = features(df)
    complete = y.notna().all(axis=1)
    train = complete & (x.index < "2012-06-01")
    cal = complete & (x.index >= "2012-06-01") & (x.index < "2012-10-01")
    test = complete & (x.index >= "2012-10-01")
    model = HistGradientBoostingRegressor(max_iter=160, max_leaf_nodes=24,
                                          early_stopping=False, random_state=17)
    model.fit(matrix(x[train]), y[train].values.ravel())

    def predict(mask):
        return np.maximum(0, model.predict(matrix(x[mask])).reshape(-1, 16)).round().astype(int)

    errors = y[cal].values - predict(cal)
    fixed = int(windows(y[train].values.mean(0)).argmax())
    days = []
    for date, p in zip(x.index[test], predict(test)):
        working = int(x.loc[date, "workingday"])
        e = errors[x.loc[cal, "workingday"].values == working]
        k = int(np.ceil(.9 * (len(e) + 1)))
        radius = np.sort(abs(e), axis=0)[k - 1].astype(int)
        scenarios = windows(np.maximum(0, p + e))
        loss = scenarios.max(1, keepdims=True) - scenarios
        tail = np.sort(loss, axis=0)[-int(np.ceil(len(e) * .2)):].mean(0)
        seasonal = y.loc[date - pd.Timedelta(days=7)].values
        previous = y.loc[:date - pd.Timedelta(days=1)]
        fallback = previous[previous.index.weekday == date.weekday()].tail(8).mean().values
        seasonal = np.where(np.isnan(seasonal), fallback, seasonal)
        days.append(dict(date=str(date.date()), work=working, p=p.tolist(),
                         actual=y.loc[date].astype(int).tolist(), radius=radius.tolist(),
                         tail=tail.round(3).tolist(), fixed=fixed,
                         weekly=int(windows(seasonal).argmax())))
    return dict(days=days, rows=len(df), splits=[int(m.sum()) for m in (train, cal, test)],
                skipped=[str(d.date()) for d in x.index[~complete & (x.index >= "2012-10-01")]])


if __name__ == "__main__":
    archive = build(load(*sys.argv[1:]))
    Path("docs/data.json").write_text(json.dumps(archive, separators=(",", ":")) + "\n")
    print({k: v for k, v in archive.items() if k != "days"})
