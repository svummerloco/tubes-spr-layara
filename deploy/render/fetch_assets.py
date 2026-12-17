"""Unduh model terlatih dan CSV hasil cleaning (di-gitignore) dari dataset privat Hugging Face.

Dijalankan saat container start di Render, sebelum uvicorn. File yang sudah ada dilewati.
Env: HF_TOKEN (token read-only, secret), HF_DATA_REPO (default addiht/layara-data).
Token tidak pernah dicetak.
"""

from __future__ import annotations

import os
import sys
import urllib.request
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent
FILES = [
    "models/cluster_cf.joblib",
    "data/processed/ratings_clean.csv",
    "data/processed/links_clean.csv",
    "data/processed/movies_metadata_clean.csv",
]


def main() -> None:
    repo = os.getenv("HF_DATA_REPO", "addiht/layara-data").strip()
    token = os.getenv("HF_TOKEN", "").strip()
    for rel in FILES:
        dest = APP_DIR / rel
        if dest.exists() and dest.stat().st_size > 0:
            continue
        dest.parent.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(f"https://huggingface.co/datasets/{repo}/resolve/main/{rel}")
        if token:
            req.add_header("Authorization", f"Bearer {token}")
        tmp = dest.with_suffix(dest.suffix + ".part")
        try:
            with urllib.request.urlopen(req, timeout=120) as resp, open(tmp, "wb") as out:
                while chunk := resp.read(1 << 20):
                    out.write(chunk)
        except Exception as exc:  # noqa: BLE001 - pesan singkat, tanpa token
            sys.exit(f"Gagal mengunduh {rel} dari {repo}: {exc}")
        tmp.replace(dest)
        print(f"diunduh: {rel} ({dest.stat().st_size // 1024} KB)", flush=True)


if __name__ == "__main__":
    main()
