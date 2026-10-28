#!/usr/bin/env python3
"""Read-only SQLite export to JSON for the PEGM PostgreSQL migration.

Run locally. The output includes hashed administrator passwords and private
messages; never commit or upload it. This script never changes the SQLite DB.
"""
import argparse
import json
import os
import pathlib
import sqlite3
import sys

TABLES = (
    "users", "settings", "projects", "experience", "education",
    "certifications", "skills", "languages", "messages", "rate_limits",
    "audit_log", "analytics_events", "courses", "lessons", "templates",
)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", required=True, help="Path to an SQLite .db file")
    parser.add_argument("--output", required=True, help="Private JSON output; preferably under data/")
    args = parser.parse_args()
    source = pathlib.Path(args.source).expanduser().resolve(strict=True)
    output = pathlib.Path(args.output).expanduser().resolve()
    if source == output or output.exists():
        parser.error("Output must be a new file, different from the source")
    output.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(f"file:{source.as_posix()}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    try:
        actual = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
        missing = set(TABLES) - actual
        if missing:
            parser.error("SQLite source incomplete: " + ", ".join(sorted(missing)))
        data = {
            "format": "pegm-sqlite-export-v1",
            "tables": {name: [dict(row) for row in con.execute('SELECT * FROM "' + name + '"')]
                       for name in TABLES},
        }
    finally:
        con.close()
    fd = os.open(output, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as target:
            json.dump(data, target, ensure_ascii=False, separators=(",", ":"))
    except Exception:
        output.unlink(missing_ok=True)
        raise
    print("Export privado guardado en", output, file=sys.stderr)
    print("Filas:", ", ".join(f"{k}={len(v)}" for k, v in data["tables"].items()), file=sys.stderr)

if __name__ == "__main__":
    main()
