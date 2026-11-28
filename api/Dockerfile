FROM python:3.11-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg espeak-ng libsndfile1 \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /srv
COPY requirements.txt requirements.lock ./
# torch from the CPU-only index (no CUDA), then every other package at its locked version
RUN pip install --no-cache-dir torch==2.5.1 --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir --no-deps -r requirements.lock

ENV HF_HOME=/models/hf \
    NLTK_DATA=/models/nltk \
    WHISPER_MODEL=base.en \
    PRONUNCIATION=1 \
    PYTHONUNBUFFERED=1
COPY app/__init__.py app/download_models.py app/
RUN python -m app.download_models
ENV HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1

COPY app app
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
