"""Run once at image build time (see Dockerfile): download every model file into the image,
so the container never needs the network to load them."""
import os

import nltk
from faster_whisper import WhisperModel

WhisperModel(os.getenv("WHISPER_MODEL", "base.en"), device="cpu", compute_type="int8")
if os.getenv("PRONUNCIATION", "1") == "1":
    from openpronounce import phones, scorer

    phones._load_model()
    phones.phone_vocab()          # vocab.json is read lazily on first use
    scorer.load_scorer("en")
    # one full scoring pass, so any other file it needs is cached while we still have network
    import numpy as np
    from openpronounce import compare_audio_with_text

    t = np.arange(16000 * 2) / 16000
    wave = (0.2 * np.sin(2 * np.pi * 150 * t) * (np.sin(2 * np.pi * 2 * t) > 0)).astype(np.float32)
    compare_audio_with_text(wave, "hello world", sampling_rate=16000,
                            acoustic=False, transcription=False, prosody=False)
for pkg in ("wordnet", "omw-1.4"):
    nltk.download(pkg, download_dir=os.environ.get("NLTK_DATA", "/models/nltk"), quiet=True)
print("models ready")
