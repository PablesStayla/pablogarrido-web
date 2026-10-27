#!/usr/bin/env python3
"""ETL reproducible de una planta concentradora FICTICIA.

Python estándar + SQLite; datos totalmente sintéticos. No representa operaciones
de CODELCO, clientes, FONDECYT ni experiencias industriales realizadas.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import sqlite3
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DESTINATION = ROOT / "src" / "lib" / "industrial-demo.json"
FIELDS = (
    "fecha", "turno", "tonelaje_t_h", "ley_cabeza_pct", "ley_concentrado_pct",
    "ley_relave_pct", "agua_m3_h", "potencia_kw",
)


def synthetic_source() -> list[dict[str, str]]:
    """Crea 21 días × 3 turnos con una falla de calidad y una anomalía."""
    rows = []
    start = date(2026, 9, 1)
    for day in range(21):
        for shift, label in enumerate(("A", "B", "C")):
            throughput = 380 + ((day * 7 + shift * 11) % 45)
            head = round(0.74 + ((day * 3 + shift) % 17) * 0.012, 3)
            concentrate = round(25 + ((day + shift * 3) % 9) * 0.28, 2)
            tail = round(0.09 + ((day * 2 + shift) % 8) * 0.006, 3)
            water = 255 + ((day * 5 + shift * 17) % 42)
            power = 6800 + ((day * 110 + shift * 140) % 900)
            if day == 10 and shift == 2:
                power = 9600  # inyección documentada para probar una alerta
            rows.append({
                "fecha": (start + timedelta(days=day)).isoformat(),
                "turno": label,
                "tonelaje_t_h": str(throughput),
                "ley_cabeza_pct": str(head),
                "ley_concentrado_pct": str(concentrate),
                "ley_relave_pct": str(tail),
                "agua_m3_h": "" if day == 4 and shift == 1 else str(water),
                "potencia_kw": str(power),
            })
    return rows


def source_csv(rows: list[dict[str, str]]) -> str:
    sink = io.StringIO()
    writer = csv.DictWriter(sink, fieldnames=FIELDS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    return sink.getvalue()


def process(rows: list[dict[str, str]]) -> dict:
    """Valida, calcula indicadores y agrega en SQL sin consultar datos externos."""
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    try:
        con.execute("""
            CREATE TABLE shift_metrics (
                fecha TEXT NOT NULL, turno TEXT NOT NULL,
                tonelaje_t_h REAL NOT NULL, recovery_pct REAL NOT NULL,
                energy_kwh_t REAL NOT NULL, water_m3_t REAL NOT NULL,
                alerta INTEGER NOT NULL,
                PRIMARY KEY (fecha, turno)
            )
        """)
        rejected: list[dict[str, str]] = []
        for raw in rows:
            try:
                if any(not str(raw.get(field, "")).strip() for field in FIELDS):
                    raise ValueError("campo obligatorio vacío")
                day = date.fromisoformat(raw["fecha"])
                shift = raw["turno"]
                if shift not in ("A", "B", "C"):
                    raise ValueError("turno inválido")
                feed = float(raw["tonelaje_t_h"])
                head = float(raw["ley_cabeza_pct"])
                concentrate = float(raw["ley_concentrado_pct"])
                tail = float(raw["ley_relave_pct"])
                water = float(raw["agua_m3_h"])
                power = float(raw["potencia_kw"])
                if not (feed > 0 and water >= 0 and power > 0):
                    raise ValueError("caudales o potencia fuera de rango")
                if not (0 < tail < head < concentrate <= 100):
                    raise ValueError("leyes incompatibles con balance de dos productos")
                recovery = round(100 * concentrate * (head - tail) / (head * (concentrate - tail)), 2)
                energy = round(power / feed, 2)
                water_specific = round(water / feed, 3)
                if not (0 <= recovery <= 100):
                    raise ValueError("recuperación fuera de rango")
                con.execute(
                    "INSERT INTO shift_metrics VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (day.isoformat(), shift, feed, recovery, energy, water_specific, int(power > 9000)),
                )
            except (ValueError, KeyError, sqlite3.IntegrityError) as exc:
                rejected.append({
                    "fecha": str(raw.get("fecha", "?")),
                    "turno": str(raw.get("turno", "?")),
                    "motivo": str(exc),
                })
        con.commit()
        records = [
            dict(row) for row in con.execute("""
                SELECT fecha, turno, tonelaje_t_h, recovery_pct,
                       energy_kwh_t, water_m3_t, alerta
                FROM shift_metrics ORDER BY fecha, turno
            """)
        ]
        daily = [
            dict(row) for row in con.execute("""
                SELECT fecha, COUNT(*) AS muestras,
                       ROUND(AVG(recovery_pct), 2) AS recovery_pct,
                       ROUND(AVG(energy_kwh_t), 2) AS energy_kwh_t,
                       ROUND(AVG(water_m3_t), 3) AS water_m3_t
                FROM shift_metrics GROUP BY fecha ORDER BY fecha
            """)
        ]
        summary = dict(con.execute("""
            SELECT COUNT(*) AS muestras,
                   ROUND(AVG(recovery_pct), 2) AS recovery_pct,
                   ROUND(AVG(energy_kwh_t), 2) AS energy_kwh_t,
                   ROUND(AVG(water_m3_t), 3) AS water_m3_t,
                   SUM(alerta) AS alertas
            FROM shift_metrics
        """).fetchone())
        return {
            "metadata": {
                "dataset": "Demostración sintética de planta concentradora",
                "provenance": "GENERADO; no representa datos de una planta real",
                "periodo": "01–21 septiembre 2026",
                "metodo": "Python → validación → SQLite → SQL GROUP BY → JSON",
            },
            "quality": {
                "recibidos": len(rows),
                "validos": len(records),
                "rechazados": rejected,
                "regla_alerta": "potencia_kw > 9000 (umbral ilustrativo)",
            },
            "summary": summary,
            "daily": daily,
            "records": records,
        }
    finally:
        con.close()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verifica que el JSON versionado es reproducible")
    parser.add_argument("--write", action="store_true", help="Regenera JSON y CSV de ejemplo")
    parser.add_argument("--csv", type=Path, help="Analiza un CSV de entrada (sin escribir archivos)")
    args = parser.parse_args()
    if args.csv and (args.check or args.write):
        parser.error("--csv no puede usarse junto con --check o --write")
    if args.csv:
        try:
            with args.csv.open("r", encoding="utf-8-sig", newline="") as handle:
                reader = csv.DictReader(handle)
                if reader.fieldnames is None or not set(FIELDS).issubset(reader.fieldnames):
                    parser.error("el CSV no contiene todas las columnas necesarias")
                rows = list(reader)
        except OSError as exc:
            parser.error("no se pudo abrir CSV: %s" % exc)
    else:
        rows = synthetic_source()
    report = process(rows)
    if args.check:
        if not DESTINATION.exists():
            print("ERROR: falta src/lib/industrial-demo.json.")
            return 1
        published = json.loads(DESTINATION.read_text(encoding="utf-8"))
        if published != report:
            print("ERROR: el JSON versionado no coincide con la ejecución reproducible.")
            for section in ("metadata", "quality", "summary", "daily", "records"):
                if published.get(section) == report.get(section):
                    continue
                if isinstance(report[section], list):
                    for index, (actual, expected) in enumerate(
                        zip(published.get(section, []), report[section])
                    ):
                        if actual != expected:
                            print("Diferencia en %s[%s]: publicado=%s | calculado=%s" %
                                  (section, index, actual, expected))
                            break
                else:
                    print("Diferencia en %s: publicado=%s | calculado=%s" %
                          (section, published.get(section), report[section]))
            return 1
        print("OK: JSON reproducible, %d registros válidos." % report["quality"]["validos"])
    elif args.write:
        DESTINATION.write_text(
            json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
        )
        (Path(__file__).parent / "datos_sinteticos.csv").write_text(
            source_csv(rows), encoding="utf-8"
        )
        print("Archivos generados: %s" % DESTINATION)
    else:
        print(json.dumps({"quality": report["quality"], "summary": report["summary"]}, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
