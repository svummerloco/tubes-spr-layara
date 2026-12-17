# Image backend Layara untuk Hugging Face Spaces (SDK: docker). Build context = isi Space hasil stage.py.
FROM python:3.12-slim

# Spaces menjalankan container sebagai uid 1000.
RUN useradd -m -u 1000 user
USER user
ENV HOME=/home/user PATH=/home/user/.local/bin:$PATH PYTHONUNBUFFERED=1
WORKDIR /home/user/app

COPY --chown=user requirements.txt .
RUN pip install --no-cache-dir --user -r requirements.txt

COPY --chown=user . .
# Folder yang ditulis saat jalan (cache TMDB, cadangan riwayat tonton/review).
RUN mkdir -p data/cache data/activity

EXPOSE 7860
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:7860/api/health', timeout=4)"
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]
