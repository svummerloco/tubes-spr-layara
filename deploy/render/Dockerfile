# Image backend Layara untuk Render (runtime: docker, plan free). Build context = root repo.
FROM python:3.12-slim

RUN useradd -m -u 1000 user
USER user
ENV HOME=/home/user PATH=/home/user/.local/bin:$PATH PYTHONUNBUFFERED=1 PORT=10000
WORKDIR /home/user/app

COPY --chown=user backend/requirements.txt .
RUN pip install --no-cache-dir --user -r requirements.txt

COPY --chown=user backend/app ./app
COPY --chown=user backend/reports ./reports
COPY --chown=user deploy/render/fetch_assets.py .
# Folder yang ditulis saat jalan (model & data diunduh, cache TMDB, cadangan riwayat tonton/review).
RUN mkdir -p models data/processed data/cache data/activity

# Render memberi port lewat env PORT (default 10000).
EXPOSE 10000
CMD ["sh", "-c", "python fetch_assets.py && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-10000}"]
