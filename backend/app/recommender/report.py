"""Mencatat tahapan program dan hasilnya ke backend/reports/ agar mudah dipindah ke laporan PDF."""

from __future__ import annotations

import json
import time
from datetime import datetime
from pathlib import Path
from typing import Any

import pandas as pd

BACKEND_DIR = Path(__file__).resolve().parents[2]
REPORTS_DIR = BACKEND_DIR / "reports"


def to_markdown(df: pd.DataFrame) -> str:
    """Tabel Markdown sederhana (tanpa dependensi `tabulate`)."""
    def fmt(v: Any) -> str:
        return f"{v:.4f}" if isinstance(v, float) else str(v)

    header = "| " + " | ".join(map(str, df.columns)) + " |"
    sep = "|" + "|".join("---" for _ in df.columns) + "|"
    rows = ["| " + " | ".join(fmt(v) for v in row) + " |" for row in df.itertuples(index=False)]
    return "\n".join([header, sep, *rows])


class StepLog:
    """Setiap `step()` menambah satu bagian bernomor di reports/run_log.md."""

    def __init__(self, title: str, filename: str = "run_log.md") -> None:
        REPORTS_DIR.mkdir(parents=True, exist_ok=True)
        self.path = REPORTS_DIR / filename
        self.n = 0
        self._t0 = time.perf_counter()
        self.path.write_text(
            f"# {title}\n\nDijalankan: {datetime.now():%Y-%m-%d %H:%M:%S}\n", encoding="utf-8"
        )

    def step(self, title: str, description: str, details: dict[str, Any] | None = None) -> None:
        self.n += 1
        elapsed = time.perf_counter() - self._t0
        lines = [f"\n## Langkah {self.n}: {title}\n", f"_t = {elapsed:.1f} detik_\n", description.strip() + "\n"]
        if details:
            lines.append("\n| Item | Nilai |\n|---|---|")
            for k, v in details.items():
                lines.append(f"| {k} | {v} |")
            lines.append("")
        with self.path.open("a", encoding="utf-8") as f:
            f.write("\n".join(lines))
        print(f"[{self.n}] {title}")

    def table(self, df: pd.DataFrame, caption: str) -> None:
        with self.path.open("a", encoding="utf-8") as f:
            f.write(f"\n**{caption}**\n\n{to_markdown(df)}\n")


def save_json(name: str, data: Any) -> Path:
    path = REPORTS_DIR / name
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    return path


def save_table(name: str, df: pd.DataFrame) -> None:
    """Simpan sebagai CSV (untuk olah data) dan Markdown (untuk ditempel ke laporan)."""
    df.to_csv(REPORTS_DIR / f"{name}.csv", index=False)
    (REPORTS_DIR / f"{name}.md").write_text(to_markdown(df) + "\n", encoding="utf-8")
