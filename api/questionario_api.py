"""Anonymous Christmas beer survey API.

Runs on the NAS behind https://api.nas-casa.win. The static recap posts here;
the season and the open/closed phase are always decided server-side in
Europe/Rome, never trusted from the browser.
"""

import json
import os
import re
import sqlite3
from datetime import datetime

from flask import Flask, current_app, jsonify, request
from flask_cors import CORS
from zoneinfo import ZoneInfo

ROME = ZoneInfo("Europe/Rome")
UUID_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$", re.I)
SEASON_RE = re.compile(r"^\d{4}$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
MAX_TEXT = 280

DEFAULT_DB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "questionario.db")

BEER_OPTIONS = ["Stout", "IPA", "Lager", "Weiss", "Sour", "Belgian", "Other"]

QUESTIONS = {
    "xmas_beer": {"type": "single", "options": BEER_OPTIONS, "other": True},
    "nye_toast": {"type": "single", "options": BEER_OPTIONS, "other": True},
    "fav_style": {"type": "multiple", "max": 2, "options": BEER_OPTIONS, "other": True},
    "strength": {
        "type": "single",
        "options": ["Alcohol-free", "Session (<4%)", "Standard (4–6%)", "Strong (6–9%)", "Imperial (9%+)", "Other"],
        "other": True,
    },
    "temperature": {
        "type": "single",
        "options": ["Ice cold", "Cold", "Cellar", "Room temp", "Other"],
        "other": True,
    },
    "brewery": {
        "type": "single",
        "options": ["Local craft", "Belgian", "German", "British", "American craft", "Italian craft", "Other"],
        "other": True,
    },
    "beer_of_life": {"type": "text", "other": False},
    "place": {
        "type": "single",
        "options": ["Bar", "Home", "Pub", "Parties", "Outdoors", "Other"],
        "other": True,
    },
    "pairing": {
        "type": "single",
        "options": ["Pizza", "Meat", "Fish", "Cheese", "Dessert", "Nothing", "Other"],
        "other": True,
    },
    "luis": {
        "type": "single",
        "options": ["Yes", "No", "Neutral", "I don't know who Luis is", "Other"],
        "other": True,
    },
    "ryan": {"type": "single", "options": ["Yes", "No", "What marathon?", "Other"], "other": True},
    "eta_1m": {"type": "date", "other": True},
    "shoutout": {"type": "text", "other": False},
}

TEXT_QIDS = [qid for qid, cfg in QUESTIONS.items() if cfg["type"] == "text"]
OTHER_QIDS = [qid + "_other" for qid, cfg in QUESTIONS.items() if cfg["other"]]
WORD_KEYS = OTHER_QIDS + TEXT_QIDS
CHOICE_QIDS = [qid for qid, cfg in QUESTIONS.items() if cfg["type"] in ("single", "multiple")]


def init_db(path):
    parent = os.path.dirname(os.path.abspath(path))
    if parent:
        os.makedirs(parent, exist_ok=True)
    conn = sqlite3.connect(path, timeout=10)
    try:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA busy_timeout=5000")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS responses (
              season TEXT NOT NULL,
              token TEXT NOT NULL,
              answers TEXT NOT NULL,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL,
              PRIMARY KEY (season, token)
            )
            """
        )
        conn.commit()
    finally:
        conn.close()


def connect():
    conn = sqlite3.connect(current_app.config["DB_PATH"], timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA busy_timeout=5000")
    return conn


def now_rome():
    return datetime.now(ROME)


def current_season():
    override = current_app.config.get("SEASON_OVERRIDE")
    if override:
        return int(override)
    now = now_rome()
    return now.year if now.month != 1 else now.year - 1


def phase_for(season):
    """Return (phase, results_available) for a season, decided by the server clock."""
    if current_app.config.get("FORCE_CLOSED"):
        return "closed", True
    now = now_rome()
    opens = datetime(season, 12, 24, tzinfo=ROME)
    results_at = datetime(season + 1, 1, 7, tzinfo=ROME)
    if opens <= now < results_at:
        return "open", False
    if now >= results_at:
        return "closed", True
    return "closed", False


def count_responses(season):
    conn = connect()
    try:
        return conn.execute("SELECT COUNT(*) FROM responses WHERE season = ?", (str(season),)).fetchone()[0]
    finally:
        conn.close()


def validate_token(token):
    return isinstance(token, str) and bool(UUID_RE.fullmatch(token))


def validate_payload(payload):
    if not isinstance(payload, dict):
        return None, "body must be a JSON object"
    season = payload.get("season")
    if not isinstance(season, (str, int)) or not SEASON_RE.fullmatch(str(season)):
        return None, "invalid season"
    token = payload.get("token")
    if not validate_token(token):
        return None, "invalid token"
    answers = payload.get("answers")
    if not isinstance(answers, dict):
        return None, "answers must be an object"

    allowed = set(QUESTIONS)
    allowed_other = {qid + "_other" for qid, cfg in QUESTIONS.items() if cfg["other"]}
    extra = set(answers) - allowed - allowed_other
    if extra:
        return None, "unknown answer keys: " + ", ".join(sorted(extra)[:5])

    clean = {}
    for qid, cfg in QUESTIONS.items():
        value = answers.get(qid)
        if value is not None and value != "" and value != []:
            qtype = cfg["type"]
            if qtype == "single":
                if not isinstance(value, str) or value not in cfg["options"]:
                    return None, "invalid value for " + qid
                clean[qid] = value
            elif qtype == "multiple":
                if (
                    not isinstance(value, list)
                    or len(value) > cfg["max"]
                    or len(set(value)) != len(value)
                    or not all(isinstance(v, str) and v in cfg["options"] for v in value)
                ):
                    return None, "invalid value for " + qid
                clean[qid] = value
            elif qtype == "text":
                if not isinstance(value, str):
                    return None, "invalid value for " + qid
                clean[qid] = value.strip()[:MAX_TEXT]
            elif qtype == "date":
                if not isinstance(value, str) or not DATE_RE.fullmatch(value):
                    return None, "invalid value for " + qid
                try:
                    datetime.strptime(value, "%Y-%m-%d")
                except ValueError:
                    return None, "invalid date for " + qid
                clean[qid] = value

        if cfg["other"]:
            other = answers.get(qid + "_other")
            if other is not None:
                if not isinstance(other, str):
                    return None, "invalid free text for " + qid
                other = other.strip()[:MAX_TEXT]
                if other:
                    clean[qid + "_other"] = other

    return {"season": str(season), "token": token, "answers": clean}, None


def create_app(config=None):
    app = Flask(__name__)
    app.config.update(
        DB_PATH=os.environ.get("QUESTIONARIO_DB", DEFAULT_DB),
        FORCE_CLOSED=os.environ.get("QUESTIONARIO_FORCE_CLOSED") == "1",
        SEASON_OVERRIDE=os.environ.get("QUESTIONARIO_SEASON_OVERRIDE") or None,
        ADMIN_TOKEN=os.environ.get("QUESTIONARIO_ADMIN_TOKEN", ""),
        CORS_ORIGINS=[
            "https://bho1996.github.io",
            r"^http://(localhost|127\.0\.0\.1)(:\d+)?$",
        ],
    )
    extra_origins = os.environ.get("QUESTIONARIO_CORS_ORIGINS", "")
    if extra_origins:
        app.config["CORS_ORIGINS"].extend(
            [o.strip() for o in extra_origins.split(",") if o.strip()]
        )
    if config:
        app.config.update(config)

    init_db(app.config["DB_PATH"])

    CORS(
        app,
        resources={r"/*": {"origins": app.config["CORS_ORIGINS"]}},
        methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
        max_age=600,
    )

    @app.get("/health")
    def health():
        return jsonify({"ok": True})

    @app.get("/status")
    def status():
        season = request.args.get("season", str(current_season()))
        if not SEASON_RE.fullmatch(str(season)):
            return jsonify({"error": "invalid season"}), 400
        phase, available = phase_for(int(season))
        return jsonify(
            {
                "season": str(season),
                "phase": phase,
                "responses": count_responses(season),
                "results_available": available,
            }
        )

    @app.get("/me")
    def me():
        season = request.args.get("season", str(current_season()))
        token = request.args.get("token", "")
        if not SEASON_RE.fullmatch(str(season)) or not validate_token(token):
            return jsonify({"error": "invalid season or token"}), 400
        conn = connect()
        try:
            row = conn.execute(
                "SELECT answers FROM responses WHERE season = ? AND token = ?",
                (str(season), token),
            ).fetchone()
        finally:
            conn.close()
        if row is None:
            return jsonify({"answered": False, "answers": None})
        return jsonify({"answered": True, "answers": json.loads(row["answers"])})

    @app.post("/responses")
    def submit():
        phase, _ = phase_for(current_season())
        if phase != "open":
            return jsonify({"error": "survey is closed"}), 403
        payload = request.get_json(silent=True)
        clean, error = validate_payload(payload)
        if error:
            return jsonify({"error": error}), 400
        if clean["season"] != str(current_season()):
            return jsonify({"error": "season mismatch"}), 400

        now = now_rome().isoformat(timespec="seconds")
        conn = connect()
        try:
            conn.execute(
                """
                INSERT INTO responses (season, token, answers, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(season, token) DO UPDATE SET
                  answers = excluded.answers,
                  updated_at = excluded.updated_at
                """,
                (
                    clean["season"],
                    clean["token"],
                    json.dumps(clean["answers"], ensure_ascii=False),
                    now,
                    now,
                ),
            )
            conn.commit()
            total = conn.execute(
                "SELECT COUNT(*) FROM responses WHERE season = ?", (clean["season"],)
            ).fetchone()[0]
        finally:
            conn.close()
        return jsonify({"ok": True, "responses": total, "phase": "open"})

    @app.get("/results")
    def results():
        season = request.args.get("season", str(current_season()))
        if not SEASON_RE.fullmatch(str(season)):
            return jsonify({"error": "invalid season"}), 400
        _, available = phase_for(int(season))
        if not available:
            return jsonify({"error": "results are not available yet"}), 403

        counts = {qid: {} for qid in CHOICE_QIDS}
        other = {key: [] for key in WORD_KEYS}
        dates = []

        conn = connect()
        try:
            rows = conn.execute(
                "SELECT answers FROM responses WHERE season = ?", (str(season),)
            ).fetchall()
        finally:
            conn.close()

        for row in rows:
            try:
                answers = json.loads(row["answers"])
            except (ValueError, TypeError):
                continue
            for qid in CHOICE_QIDS:
                value = answers.get(qid)
                if value is None:
                    continue
                values = value if isinstance(value, list) else [value]
                for v in values:
                    if isinstance(v, str):
                        counts[qid][v] = counts[qid].get(v, 0) + 1
            for key in WORD_KEYS:
                value = answers.get(key)
                if isinstance(value, str) and value.strip():
                    other[key].append(value.strip()[:MAX_TEXT])
            eta = answers.get("eta_1m")
            if isinstance(eta, str) and DATE_RE.fullmatch(eta):
                dates.append(eta)

        return jsonify(
            {
                "season": str(season),
                "counts": counts,
                "other": other,
                "dates": dates,
                "responses": len(rows),
            }
        )

    @app.get("/admin")
    def admin():
        season = request.args.get("season", str(current_season()))
        token = request.args.get("token", "")
        expected = current_app.config["ADMIN_TOKEN"]
        if not expected or token != expected:
            return jsonify({"error": "forbidden"}), 403
        if not SEASON_RE.fullmatch(str(season)):
            return jsonify({"error": "invalid season"}), 400
        conn = connect()
        try:
            rows = conn.execute(
                "SELECT season, token, answers, created_at, updated_at "
                "FROM responses WHERE season = ? ORDER BY created_at, token",
                (str(season),),
            ).fetchall()
        finally:
            conn.close()
        return jsonify(
            {
                "season": str(season),
                "responses": [
                    {
                        "season": r["season"],
                        "token": r["token"],
                        "answers": json.loads(r["answers"]),
                        "created_at": r["created_at"],
                        "updated_at": r["updated_at"],
                    }
                    for r in rows
                ],
            }
        )

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "5000")))
