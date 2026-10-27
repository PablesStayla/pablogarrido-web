"""Pruebas sin dependencias externas para demostrar reproducibilidad y validación."""
import csv
import io
import unittest

from pipeline import FIELDS, process, source_csv, synthetic_source


class IndustrialPipelineTests(unittest.TestCase):
    def test_source_is_reproducible(self):
        self.assertEqual(synthetic_source(), synthetic_source())
        self.assertEqual(len(synthetic_source()), 63)
        self.assertEqual(len(list(csv.DictReader(io.StringIO(source_csv(synthetic_source()))))), 63)
        self.assertEqual(tuple(next(csv.reader(io.StringIO(source_csv(synthetic_source()))))), FIELDS)

    def test_reloading_public_csv_preserves_results(self):
        rows = synthetic_source()
        csv_rows = list(csv.DictReader(io.StringIO(source_csv(rows))))
        self.assertEqual(process(csv_rows), process(rows))

    def test_quality_and_outlier(self):
        report = process(synthetic_source())
        self.assertEqual(report["quality"]["recibidos"], 63)
        self.assertEqual(report["quality"]["validos"], 62)
        self.assertEqual(len(report["quality"]["rechazados"]), 1)
        self.assertEqual(report["quality"]["rechazados"][0]["turno"], "B")
        self.assertEqual(report["summary"]["alertas"], 1)
        self.assertEqual(len(report["daily"]), 21)

    def test_recovery_is_physical_and_metrics_positive(self):
        for row in process(synthetic_source())["records"]:
            self.assertTrue(0 <= row["recovery_pct"] <= 100)
            self.assertGreater(row["energy_kwh_t"], 0)
            self.assertGreaterEqual(row["water_m3_t"], 0)

    def test_sql_daily_groups_match_records(self):
        report = process(synthetic_source())
        self.assertEqual(sum(day["muestras"] for day in report["daily"]), 62)
        self.assertEqual(report["daily"][4]["muestras"], 2)

    def test_duplicate_is_rejected_without_crashing(self):
        rows = synthetic_source()
        rows.append(dict(rows[0]))
        report = process(rows)
        self.assertEqual(report["quality"]["validos"], 62)
        self.assertEqual(len(report["quality"]["rechazados"]), 2)

    def test_invalid_metallurgical_assumptions_are_rejected(self):
        rows = synthetic_source()
        rows[0]["ley_relave_pct"] = "100"
        report = process(rows)
        self.assertEqual(report["quality"]["validos"], 61)
        self.assertTrue(any("leyes incompatibles" in v["motivo"] for v in report["quality"]["rechazados"]))


if __name__ == "__main__":
    unittest.main()
