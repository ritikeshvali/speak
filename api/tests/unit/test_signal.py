from app.services import audio, prosody
from tests.conftest import synth


def test_silences_and_pitch_on_synthetic_audio():
    x = synth([(0.5, 1.5), (1.7, 2.5), (3.5, 4.5)], 5.0)
    sil, level = audio.silences(x)
    assert level["dynamic_db"] > 20
    long = [s for s in sil if s[1] - s[0] > 0.5]
    assert len(long) == 1 and abs(long[0][0] - 2.5) < 0.1 and abs(long[0][1] - 3.5) < 0.1
    p = prosody.pitch(x)
    assert 110 < p["median_hz"] < 190 and 1.0 < p["spread_st"] < 6
    assert len(audio.envelope(x)) > 50


def test_decode_rejects_garbage():
    import pytest
    with pytest.raises(audio.AudioError):
        audio.decode(b"not audio")
