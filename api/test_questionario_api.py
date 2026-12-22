"""Run from the repo root: python3 -m unittest discover -s api -p 'test_*.py' -v"""

import json
import os
import sys
import tempfile
import unittest
from datetime import datetime
from unittest.mock import patch

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import questionario_api as api  # noqa: E402

ROME = api.ROME
OPEN = datetime(2026, 12, 28, 12, 0, tzinfo=ROME)
PRE = datetime(2026, 12, 20, 12, 0, tzinfo=ROME)
AFTER = datetime(2027, 1, 7, 0, 0, tzinfo=ROME)
LAST_DAY = datetime(2027, 1, 6, 23, 59, tzinfo=ROME)

TOKEN = "12345678-1234-4234-8234-123456789abc"


def payload(answers=None, token=TOKEN, season="2026"):
    return {
        "season": season,
        "token": token,
        "answers": answers if answers is not None else {"xmas_beer": "Stout", "xmas_beer_other": "Imperial stout"},
    }


class ApiTestCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db = os.path.join(self.tmp.name, "questionario.db")
        self.app = api.create_app(
            {
                "TESTING": True,
                "DB_PATH": self.db,
                "FORCE_CLOSED": False,
                "SEASON_OVERRIDE": None,
                "ADMIN_TOKEN": "test-admin-token",
            }
        )
        self.client = self.app.test_client()

    def tearDown(self):
        self.tmp.cleanup()

    def test_health(self):
        self.assertEqual(self.client.get("/health").get_json(), {"ok": True})

    def test_status_open_then_results_hidden(self):
        with patch.object(api, "now_rome", return_value=OPEN):
            body = self.client.get("/status?season=2026").get_json()
        self.assertEqual(body["season"], "2026")
        self.assertEqual(body["phase"], "open")
        self.assertFalse(body["results_available"])
        self.assertEqual(body["responses"], 0)

    def test_status_before_window(self):
        with patch.object(api, "now_rome", return_value=PRE):
            body = self.client.get("/status?season=2026").get_json()
        self.assertEqual(body["phase"], "closed")
        self.assertFalse(body["results_available"])

    def test_submit_and_upsert(self):
        with patch.object(api, "now_rome", return_value=OPEN):
            first = self.client.post("/responses", json=payload({"xmas_beer": "Stout"}))
            self.assertEqual(first.status_code, 200)
            self.assertEqual(first.get_json()["responses"], 1)

            me = self.client.get(f"/me?season=2026&token={TOKEN}").get_json()
            self.assertTrue(me["answered"])
            self.assertEqual(me["answers"]["xmas_beer"], "Stout")

            second = self.client.post(
                "/responses", json=payload({"xmas_beer": "IPA", "fav_style": ["Stout", "Sour"]})
            )
            self.assertEqual(second.status_code, 200)
            self.assertEqual(second.get_json()["responses"], 1)

            me = self.client.get(f"/me?season=2026&token={TOKEN}").get_json()
            self.assertEqual(me["answers"]["xmas_beer"], "IPA")
            self.assertEqual(me["answers"]["fav_style"], ["Stout", "Sour"])

    def test_submit_closed_rejected(self):
        with patch.object(api, "now_rome", return_value=PRE):
            res = self.client.post("/responses", json=payload())
        self.assertEqual(res.status_code, 403)

    def test_force_closed(self):
        self.app.config["FORCE_CLOSED"] = True
        with patch.object(api, "now_rome", return_value=OPEN):
            status = self.client.get("/status?season=2026").get_json()
            res = self.client.post("/responses", json=payload())
        self.assertEqual(status["phase"], "closed")
        self.assertTrue(status["results_available"])
        self.assertEqual(res.status_code, 403)

    def test_results_boundary_january_7(self):
        with patch.object(api, "now_rome", return_value=LAST_DAY):
            status = self.client.get("/status?season=2026").get_json()
            submit = self.client.post("/responses", json=payload())
        self.assertEqual(status["phase"], "open")
        self.assertFalse(status["results_available"])
        self.assertEqual(submit.status_code, 200)
        with patch.object(api, "now_rome", return_value=AFTER):
            status = self.client.get("/status?season=2026").get_json()
            submit = self.client.post("/responses", json=payload())
        self.assertEqual(status["phase"], "closed")
        self.assertTrue(status["results_available"])
        self.assertEqual(submit.status_code, 403)

    def test_results_403_before_200_after(self):
        with patch.object(api, "now_rome", return_value=OPEN):
            self.client.post("/responses", json=payload())
            self.assertEqual(self.client.get("/results?season=2026").status_code, 403)
        with patch.object(api, "now_rome", return_value=AFTER):
            res = self.client.get("/results?season=2026")
        self.assertEqual(res.status_code, 200)
        body = res.get_json()
        self.assertEqual(body["responses"], 1)
        self.assertEqual(body["counts"]["xmas_beer"]["Stout"], 1)
        self.assertEqual(body["counts"]["fav_style"], {})

    def test_results_word_sources_and_dates(self):
        answers = {
            "xmas_beer": "Stout",
            "fav_style": ["IPA", "Sour"],
            "brewery_other": "Birrificio Test",
            "beer_of_life": "A cold one",
            "shoutout": "Keep pouring",
            "eta_1m": "2031-06-01",
        }
        with patch.object(api, "now_rome", return_value=OPEN):
            self.client.post("/responses", json=payload(answers))
        with patch.object(api, "now_rome", return_value=AFTER):
            body = self.client.get("/results?season=2026").get_json()
        self.assertEqual(body["counts"]["fav_style"]["IPA"], 1)
        self.assertEqual(body["counts"]["fav_style"]["Sour"], 1)
        self.assertEqual(body["other"]["brewery_other"], ["Birrificio Test"])
        self.assertEqual(body["other"]["beer_of_life"], ["A cold one"])
        self.assertEqual(body["other"]["shoutout"], ["Keep pouring"])
        self.assertEqual(body["dates"], ["2031-06-01"])

    def test_validation(self):
        bad = [
            payload(token="not-a-uuid"),
            payload({"xmas_beer": "Cider"}),
            payload({"fav_style": ["Stout", "IPA", "Lager"]}),
            payload({"eta_1m": "2026/12/28"}),
            payload({"xmas_beer": "Stout", "nickname": "Giovanni"}),
            payload({"xmas_beer": "Stout", "phone": "+39 333 1234567"}),
            payload({"xmas_beer": "Stout"}, season="1999"),
        ]
        with patch.object(api, "now_rome", return_value=OPEN):
            for item in bad:
                with self.subTest(item=item):
                    self.assertEqual(self.client.post("/responses", json=item).status_code, 400)

    def test_text_is_truncated_server_side(self):
        with patch.object(api, "now_rome", return_value=OPEN):
            self.client.post("/responses", json=payload({"beer_of_life": "x" * 281}))
            me = self.client.get(f"/me?season=2026&token={TOKEN}").get_json()
        self.assertEqual(len(me["answers"]["beer_of_life"]), api.MAX_TEXT)

    def test_admin_protected(self):
        with patch.object(api, "now_rome", return_value=OPEN):
            self.client.post("/responses", json=payload())
        self.assertEqual(self.client.get("/admin?season=2026").status_code, 403)
        self.assertEqual(self.client.get("/admin?season=2026&token=wrong").status_code, 403)
        with patch.object(api, "now_rome", return_value=AFTER):
            res = self.client.get("/admin?season=2026&token=test-admin-token")
        self.assertEqual(res.status_code, 200)
        rows = res.get_json()["responses"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["answers"]["xmas_beer"], "Stout")

    def test_cors_preflight(self):
        res = self.client.open(
            "/responses",
            method="OPTIONS",
            headers={
                "Origin": "https://bho1996.github.io",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Content-Type",
            },
        )
        self.assertIn(res.status_code, (200, 204))
        self.assertEqual(
            res.headers.get("Access-Control-Allow-Origin"), "https://bho1996.github.io"
        )
        self.assertIn("POST", res.headers.get("Access-Control-Allow-Methods", ""))
        self.assertIn("Content-Type", res.headers.get("Access-Control-Allow-Headers", ""))

        local = self.client.open(
            "/status",
            method="OPTIONS",
            headers={
                "Origin": "http://localhost:8001",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "Accept",
            },
        )
        self.assertEqual(local.headers.get("Access-Control-Allow-Origin"), "http://localhost:8001")

    def test_time_capsule_previous_season(self):
        with patch.object(api, "now_rome", return_value=OPEN):
            self.client.post("/responses", json=payload())
        with patch.object(api, "now_rome", return_value=AFTER):
            current = self.client.get("/results?season=2026").get_json()
            previous = self.client.get("/results?season=2025").get_json()
        self.assertEqual(current["responses"], 1)
        self.assertEqual(previous["responses"], 0)
        self.assertEqual(previous["season"], "2025")
        self.assertIn("counts", previous)


if __name__ == "__main__":
    unittest.main()
