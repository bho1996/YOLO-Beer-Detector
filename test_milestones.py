import unittest
import pandas as pd

import stats as S


class TestMilestoneSnipers(unittest.TestCase):
    def _df(self, specs):
        rows = []
        base = pd.Timestamp("2026-11-26 20:00:00")
        for i, (utente, tipo, beers) in enumerate(specs):
            rows.append({
                "data_ora_dt": base + pd.Timedelta(minutes=i),
                "utente": utente,
                "tipo_file": tipo,
                "beers": beers,
            })
        return pd.DataFrame(rows)

    def test_picks_first_video_within_window_not_photo(self):
        # ghost=980 -> crossing 1000 at index 19 (photo_guy), but first video is at 994 (-6)
        specs = [("photo_a", "foto", 1)] * 13
        specs.append(("vid_first", "video", 1))   # cum=994 (-6)
        specs.append(("vid_second", "video", 1))  # cum=995 (-5)
        specs.extend([("photo_b", "foto", 1)] * 10)  # crosses 1000 on photo_b
        df = self._df(specs)

        ms = S.milestones(df, ghost=980, step=1000, window=35)
        self.assertEqual(len(ms), 1)
        self.assertEqual(ms.iloc[0]["Milestone"], "1,000 Beers")
        self.assertEqual(ms.iloc[0]["Sniper"], "vid_first")

    def test_skips_milestone_when_no_video_in_window(self):
        specs = [("photo_only", "foto", 1)] * 30
        df = self._df(specs)
        ms = S.milestones(df, ghost=980, step=1000, window=35)
        self.assertTrue(ms.empty)

    def test_override_still_applies(self):
        specs = [("photo_only", "foto", 1)] * 30
        df = self._df(specs)
        ms = S.milestones(df, ghost=980, step=1000, overrides={"1000": "Adhemar"}, window=35)
        self.assertEqual(len(ms), 1)
        self.assertEqual(ms.iloc[0]["Sniper"], "Adhemar")


if __name__ == "__main__":
    unittest.main()
