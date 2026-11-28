from app.domain.alignment import HypWord, align
from app.domain.metrics import band
from app.domain.text import ref_tokens
from tests.conftest import TEXT


def test_breaks_from_punctuation_and_line_ends():
    ref = ref_tokens(TEXT, poem=True)
    assert ref[-1].brk == 0  # nothing expected after the last word
    assert [t.text for t in ref if t.brk >= 0.6] == ["you", "you,", "you,"]
    prose = ref_tokens("I came, I saw. Then I left", poem=False)
    assert [(t.text, t.kind) for t in prose if t.kind] == [("came,", "comma"), ("saw.", "sentence")]


def test_align_finds_filler_missed_and_substitution():
    ref = ref_tokens("the cat sat on the mat", poem=False)
    hyp = [HypWord(w, i, i + 0.5) for i, w in enumerate(["the", "um", "cat", "sat", "in", "the", "mat"])]
    al = align(ref, hyp)
    assert al.status == ["ok", "ok", "ok", "sub", "ok", "ok"]
    assert [e["word"] for e in al.extras if e["filler"]] == ["um"]
    hyp2 = [HypWord(w, i, i + 0.5) for i, w in enumerate(["the", "cat", "on", "the", "mat"])]
    assert align(ref, hyp2).status[2] == "missed"


def test_band():
    assert band(120, 100, 150, 2.5, 2.5) == 100
    assert band(90, 100, 150, 2.5, 2.5) == 75
    assert band(300, 100, 150, 2.5, 2.5) == 0
