import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

import pandas as pd

import mobility as m


class Mobility(unittest.TestCase):
    def test_month_boundary(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/'x.zip'
            with zipfile.ZipFile(path, 'w') as z:
                z.writestr('rides.csv', 'ride_id,started_at\n' +
                           ''.join(f'{i},2026-02-01 10:00:00\n' for i in range(101)) +
                           'other,2026-01-31 23:59:59\n')
            self.assertEqual(m.aggregate(path, '202602'), ([('2026-02-01', 10, 101)], 1))
            with self.assertRaises(ValueError):
                m.aggregate(path, '202603')

    def test_asof(self):
        frame = pd.DataFrame(index=pd.date_range('2026-01-01', '2026-02-28'))
        sources = {'202601': {'published': '2026-02-05'}, '202602': {'published':'2026-03-10'}}
        with patch('mobility.forecast') as f:
            m.fit(frame, sources, m.date(2026,3,10), None)
            self.assertEqual(len(f.call_args.args[0]), 31)

    def test_delayed_scoring(self):
        ledger = {'2026-03-01': {'p':[42]}, '2026-03-02': {'p':[34]}}
        frame = pd.DataFrame([[30]], index=pd.to_datetime(['2026-03-01']))
        m.score(ledger, frame)
        self.assertEqual(ledger['2026-03-01'], {'p':[42], 'actual':[30]})
        self.assertNotIn('actual', ledger['2026-03-02'])
        with self.assertRaises(ValueError):
            m.score(ledger, frame + 1)
