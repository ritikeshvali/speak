"""Run at image build time so models are baked into the image (no downloads on cold start)."""
import os

import nltk
from faster_whisper import WhisperModel

WhisperModel(os.getenv("WHISPER_MODEL", "base.en"), device="cpu", compute_type="int8")
if os.getenv("PRONUNCIATION", "1") == "1":
    from openpronounce import phones, scorer

    phones._load_model()
    scorer.load_scorer("en")
for pkg in ("wordnet", "omw-1.4"):
    nltk.download(pkg, download_dir=os.environ.get("NLTK_DATA", "/models/nltk"), quiet=True)
print("models ready")
