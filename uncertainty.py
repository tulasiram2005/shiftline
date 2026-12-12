"""Exploratory paired moving-block bootstrap on scored days."""
import json
from pathlib import Path
import numpy as np
from train import windows

days = json.loads(Path("docs/data.json").read_text())["days"]
actual = windows(np.array([d["actual"] for d in days]))
point = windows(np.array([d["p"] for d in days]))
blend = point - np.array([d["tail"] for d in days])
idx = np.arange(len(days))
peak = actual[idx, point.argmax(1)]
rng = np.random.default_rng(2026)
# Sample 7 consecutive scored observations per block, wrapping at the boundary.
starts = rng.integers(0, len(days), size=(10000, 13, 1))
samples = ((starts + np.arange(7)) % len(days)).reshape(10000, -1)[:, :len(days)]
for name, strategy in [("weekly", [d["weekly"] for d in days]), ("blend", blend.argmax(1))]:
    delta = peak - actual[idx, strategy]
    print(name, "minus peak gap", delta.mean(), np.percentile(delta[samples].mean(1), [2.5,97.5]))
