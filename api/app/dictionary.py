"""Word meanings from WordNet (Princeton, open licence), via NLTK."""

from __future__ import annotations

from functools import lru_cache

POS = {"n": "noun", "v": "verb", "a": "adjective", "s": "adjective", "r": "adverb"}


@lru_cache(maxsize=4096)
def define(word: str) -> dict:
    from nltk.corpus import wordnet as wn

    w = word.lower().strip().replace("’", "'").strip("'-")
    if not w:
        return {"word": word, "senses": []}
    lemmas = []
    for pos in ("n", "v", "a", "r"):
        m = wn.morphy(w, pos)
        if m and m not in lemmas:
            lemmas.append(m)
    if not lemmas:
        lemmas = [w]
    senses, seen = [], set()
    for lemma in lemmas:
        for s in wn.synsets(lemma.replace("-", "_")):
            d = s.definition()
            if d in seen:
                continue
            seen.add(d)
            ex = s.examples()
            senses.append({"pos": POS.get(s.pos(), s.pos()), "def": d, "example": ex[0] if ex else None})
            if len(senses) >= 4:
                break
        if len(senses) >= 4:
            break
    return {"word": w, "lemma": lemmas[0], "senses": senses}
