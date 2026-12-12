"""Monthly trip ingestion, point-in-time backtests and a first-issue forecast ledger."""
from datetime import date, datetime, timedelta
from hashlib import sha256
from pathlib import Path
from zoneinfo import ZoneInfo
import json
import sqlite3
import sys
import urllib.request
import xml.etree.ElementTree as ET
import zipfile

import numpy as np
import pandas as pd
from pandas.tseries.holiday import USFederalHolidayCalendar
from sklearn.ensemble import HistGradientBoostingRegressor

BASE = 'https://s3.amazonaws.com/capitalbikeshare-data/'
NY = ZoneInfo('America/New_York')
OUTPUT = Path('docs/outlook.json')
HOURS = np.arange(6, 22)


def fetch(url, limit):
    with urllib.request.urlopen(url, timeout=100) as response:
        raw = response.read(limit + 1)
    if len(raw) > limit:
        raise ValueError('Download exceeds size limit')
    return raw


def aggregate(file, month):
    with zipfile.ZipFile(file) as archive:
        files = [x for x in archive.infolist() if x.filename.lower().endswith('.csv')
                 and not x.filename.startswith('__MACOSX')]
        if len(files) != 1 or files[0].file_size > 600_000_000:
            raise ValueError(f'Unexpected archive layout for {month}')
        with archive.open(files[0]) as src:
            frame = pd.read_csv(src, usecols=['ride_id', 'started_at'], dtype=str)
    if frame.isna().any().any() or frame.ride_id.duplicated().any():
        raise ValueError(f'Missing or duplicate records in {month}')
    times = pd.to_datetime(frame.started_at, format='ISO8601')
    # Restrict the estimand to starts in the corresponding monthly file.
    start = pd.to_datetime(month, format='%Y%m')
    inside = (times >= start) & (times < start + pd.offsets.MonthBegin())
    if inside.mean() < .99:
        raise ValueError(f'Date mismatch in {month}')
    counts = times[inside].dt.floor('h').value_counts()
    return [(str(t.date()), t.hour, int(n)) for t, n in counts.items()], int((~inside).sum())


def ingest(root, today):
    root.mkdir(exist_ok=True, parents=True)
    listing = ET.fromstring(fetch(BASE, 4_000_000))
    objects = {e.findtext('{*}Key'): e for e in listing.findall('{*}Contents')}
    db = sqlite3.connect(':memory:')
    db.execute('CREATE TABLE starts(day TEXT, hour INTEGER, trips INTEGER, PRIMARY KEY(day,hour))')
    manifest = {}
    for when in pd.date_range('2024-12-01', today, freq='MS')[:-1]:
        month = when.strftime('%Y%m')
        name = month + '-capitalbikeshare-tripdata.zip'
        if name not in objects:
            raise ValueError(f'Month pending or missing: {month}')
        obj = objects[name]
        file = root / (month + '.zip')
        size = int(obj.findtext('{*}Size'))
        if not file.exists() or file.stat().st_size != size:
            file.write_bytes(fetch(BASE + name, 120_000_000))
        if file.stat().st_size != size:
            raise ValueError('Incomplete download')
        digest = sha256(file.read_bytes()).hexdigest()
        cache = root / (digest + '.json')
        if not cache.exists():
            cache.write_text(json.dumps(aggregate(file, month)))
        rows, excluded = json.loads(cache.read_text())
        db.executemany('INSERT INTO starts VALUES(?,?,?)', rows)
        manifest[month] = dict(sha256=digest, published=obj.findtext('{*}LastModified')[:10],
                               excluded=excluded, rides=sum(r[2] for r in rows))
        print(month, manifest[month]['rides'], flush=True)
    query = """SELECT day, hour, SUM(trips) n FROM starts WHERE hour BETWEEN 6 AND 21
               GROUP BY day, hour ORDER BY day, hour"""
    frame = pd.read_sql_query(query, db, parse_dates=['day']).pivot(index='day', columns='hour', values='n')
    expected = pd.date_range('2024-12-01', today.replace(day=1) - timedelta(days=1))
    frame = frame.reindex(index=expected, columns=HOURS)
    if frame.isna().any().any():
        raise ValueError(f'Incomplete hours: {frame[frame.isna().any(axis=1)].index}')
    return frame, manifest


def design(dates):
    h = np.tile(HOURS, len(dates))
    days = dates.repeat(len(HOURS))
    holiday = USFederalHolidayCalendar().holidays(dates.min(), dates.max())
    dow = days.weekday
    season = days.dayofyear * 2 * np.pi / 365.25
    return np.column_stack([h, dow, (dow >= 5) | days.isin(holiday), days.isin(holiday),
                            np.sin(season), np.cos(season), (days - pd.Timestamp('2024-01-01')).days])


def forecast(history, dates):
    if history.index.max() >= dates.min():
        raise ValueError('Temporal overlap')
    model = HistGradientBoostingRegressor(max_iter=120, max_leaf_nodes=23,
                                          early_stopping=False, random_state=17)
    model.fit(design(history.index), history.values.ravel())
    prediction = model.predict(design(dates)).reshape(-1, 16).clip(0).round().astype(int)
    recent = history.groupby(history.index.weekday).tail(8)
    baseline = recent.groupby(recent.index.weekday).mean().round().astype(int)
    return {str(d.date()): dict(p=p.tolist(), base=baseline.loc[d.weekday()].tolist())
            for d, p in zip(dates, prediction)}


def fit(frame, manifest, issued, dates):
    available = [m for m, entry in manifest.items() if entry['published'] < str(issued)]
    history = frame[frame.index.strftime('%Y%m').isin(available)]
    return forecast(history, dates)


def score(ledger, frame):
    for day, record in ledger.items():
        if pd.Timestamp(day) in frame.index:
            actual = frame.loc[day].tolist()
            if 'actual' in record and actual != record['actual']:
                raise ValueError('Previously scored observation changed')
            record['actual'] = actual


def build(frame, manifest, today, prior):
    for m, old in prior.get('sources', {}).items():
        if manifest.get(m) != old:
            raise ValueError(f'Source revision requires review: {m}')
    replay = {}
    for month in pd.date_range('2026-02-01', frame.index.max(), freq='MS'):
        origin = month + pd.Timedelta(days=9)
        end = min(origin + pd.DateOffset(months=1), frame.index.max() + pd.Timedelta(days=1))
        if end <= origin:
            continue
        dates = pd.date_range(origin, end, inclusive='left')
        replay.update(fit(frame, manifest, origin.date(), dates))
    score(replay, frame)
    errors = np.array([np.subtract(r['actual'], r['p']) for r in list(replay.values())[:89]])
    radius = np.sort(abs(errors), axis=0)[int(np.ceil(.9*(len(errors)+1)))-1].tolist()
    ledger = prior.get('ledger', {})
    score(ledger, frame)
    dates = pd.date_range(today + timedelta(days=1), periods=45)
    for day, record in fit(frame, manifest, today, dates).items():
        ledger.setdefault(day, dict(**record, issued=str(today), through=str(frame.index[-1].date())))
    return dict(version=2, updated=str(today), through=str(frame.index[-1].date()),
                sources=manifest, radius=radius, ledger=ledger,
                replay={k:v for k,v in replay.items() if k >= '2026-05-10'})


if __name__ == '__main__':
    today = datetime.now(NY).date()
    prior = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
    data = build(*ingest(Path(sys.argv[1]), today), today, prior)
    OUTPUT.write_text(json.dumps(data, separators=(',', ':'))+'\n')
