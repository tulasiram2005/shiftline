import unittest
import json
from pathlib import Path
import pandas as pd
import numpy as np
from train import features, windows


class Audit(unittest.TestCase):
    def test_lags(self):
        dates = pd.date_range("2012-01-01", periods=20)
        df = pd.DataFrame(dict(dteday=dates.repeat(16), hr=list(range(6,22))*20,
                               workingday=1, holiday=0, cnt=2))
        x, _ = features(df)
        df.loc[df.dteday >= dates[-2], "cnt"] = 999
        changed, _ = features(df)
        pd.testing.assert_frame_equal(x.iloc[:-1], changed.iloc[:-1])
        self.assertEqual(changed.iloc[-1].yesterday6, 999)

    def test_windows(self):
        self.assertEqual(windows(np.arange(16)).tolist(), list(range(3,43,3)))

    def test_archive(self):
        data = json.loads(Path("docs/data.json").read_text())
        self.assertEqual(data["splits"], [511,122,90])
        self.assertEqual(sorted([d["date"] for d in data["days"]] + data["skipped"]),
                         list(pd.date_range("2012-10-01","2012-12-31").strftime("%Y-%m-%d")))
        for d in data["days"]:
            for key in ["p","radius","actual","tail"]:
                self.assertEqual(len(d[key]), 14 if key == "tail" else 16)
                self.assertTrue(all(0 <= v < 10000 for v in d[key]))
