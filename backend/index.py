"""Entrypoint backend Layara di Vercel (Python runtime, FastAPI). Lokal tetap: uvicorn app.main:app.

Model dan CSV hasil cleaning di-gitignore, jadi tidak ikut bundle. Saat cold start file itu diunduh
dari dataset privat Hugging Face (HF_DATA_REPO, default addiht/layara-data) ke /tmp, satu-satunya
folder yang boleh ditulis di Vercel. Token (HF_TOKEN atau HF_READ_TOKEN) tidak pernah dicetak.
"""

from __future__ import annotations

import os
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent

if os.getenv("VERCEL"):
    _root = Path("/tmp/layara")
    os.environ.setdefault("LAYARA_DATA_DIR", str(_root / "data"))
    os.environ.setdefault("MODEL_PATH", str(_root / "models" / "cluster_cf.joblib"))


def fetch_assets() -> None:
    data_dir = Path(os.getenv("LAYARA_DATA_DIR", "").strip() or HERE / "data")
    model = Path(os.getenv("MODEL_PATH", "").strip() or "models/cluster_cf.joblib")
    model = model if model.is_absolute() else HERE / model
    files = {
        "models/cluster_cf.joblib": model,
        "data/processed/ratings_clean.csv": data_dir / "processed" / "ratings_clean.csv",
        "data/processed/links_clean.csv": data_dir / "processed" / "links_clean.csv",
        "data/processed/movies_metadata_clean.csv": data_dir / "processed" / "movies_metadata_clean.csv",
    }
    repo = os.getenv("HF_DATA_REPO", "addiht/layara-data").strip()
    token = (os.getenv("HF_TOKEN") or os.getenv("HF_READ_TOKEN") or "").strip()
    for rel, dest in files.items():
        if dest.exists() and dest.stat().st_size > 0:
            continue
        dest.parent.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(f"https://huggingface.co/datasets/{repo}/resolve/main/{rel}")
        if token:
            req.add_header("Authorization", f"Bearer {token}")
        tmp = dest.with_name(dest.name + ".part")
        try:
            with urllib.request.urlopen(req, timeout=60) as resp, open(tmp, "wb") as out:
                while chunk := resp.read(1 << 20):
                    out.write(chunk)
        except Exception as exc:  # noqa: BLE001 - pesan singkat, tanpa token
            print(f"Gagal mengunduh {rel} dari {repo}: {type(exc).__name__}", file=sys.stderr, flush=True)
            continue
        tmp.replace(dest)
        print(f"diunduh: {rel} ({dest.stat().st_size // 1024} KB)", flush=True)


if os.getenv("VERCEL"):
    fetch_assets()

from app.main import app  # noqa: E402  (setelah env dan aset siap)

__all__ = ["app"]
