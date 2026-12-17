"""Siapkan isi Space Hugging Face untuk backend Layara di folder tujuan.

    python deploy/hf-space/stage.py <folder-tujuan>
    hf upload <user>/layara-api <folder-tujuan> . --repo-type space

Yang disalin: kode backend, laporan, model terlatih, dan data hasil cleaning yang dibaca API.
File .env TIDAK pernah ikut; secret diisi di Settings Space.
"""

from __future__ import annotations

import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BACKEND = ROOT / "backend"
# File hasil cleaning yang dibaca saat API jalan (lihat app/recommender/data.py dan app/services/catalog.py).
RUNTIME_DATA = ["ratings_clean.csv", "links_clean.csv", "movies_metadata_clean.csv"]


def main(dest: Path) -> None:
    if dest.exists():
        shutil.rmtree(dest)
    dest.mkdir(parents=True)
    ignore = shutil.ignore_patterns("__pycache__", "*.pyc", ".env", ".env.*")
    shutil.copytree(BACKEND / "app", dest / "app", ignore=ignore)
    shutil.copytree(BACKEND / "reports", dest / "reports", ignore=ignore)
    shutil.copy2(BACKEND / "requirements.txt", dest / "requirements.txt")
    model = BACKEND / "models" / "cluster_cf.joblib"
    if not model.exists():
        sys.exit("Model belum ada. Jalankan dulu: python -m app.recommender.train")
    (dest / "models").mkdir()
    shutil.copy2(model, dest / "models" / model.name)
    (dest / "data" / "processed").mkdir(parents=True)
    for name in RUNTIME_DATA:
        src = BACKEND / "data" / "processed" / name
        if not src.exists():
            sys.exit(f"{src} belum ada. Jalankan dulu: python -m app.recommender.clean")
        shutil.copy2(src, dest / "data" / "processed" / name)
    for name in ("Dockerfile", "README.md"):
        shutil.copy2(HERE / name, dest / name)
    (dest / ".gitattributes").write_text("*.csv filter=lfs diff=lfs merge=lfs -text\n*.joblib filter=lfs diff=lfs merge=lfs -text\n")
    print(f"Space siap di {dest}")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "deploy" / "_space")
