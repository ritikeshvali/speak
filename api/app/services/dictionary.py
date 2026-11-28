"""Word meanings from WordNet (via NLTK)."""

from __future__ import annotations

from functools import lru_cache

POS = {"n": "noun", "v": "verb", "a": "adjective", "s": "adjective", "r": "adverb"}


class WordNetDictionary:
    @lru_cache(maxsize=4096)
    def define(self, word: str) -> dict:
        from nltk.corpus import wordnet as wn

        w = word.lower().strip().replace("’", "'").strip("'-")
        lemmas = [m for pos in "nvar" if (m := wn.morphy(w, pos))] or [w]
        lemmas = list(dict.fromkeys(lemmas))
        senses, seen = [], set()
        for lemma in lemmas:
            for s in wn.synsets(lemma.replace("-", "_")):
                if s.definition() in seen:
                    continue
                seen.add(s.definition())
                ex = s.examples()
                senses.append({"pos": POS.get(s.pos(), s.pos()), "definition": s.definition(),
                               "example": ex[0] if ex else None})
                if len(senses) >= 4:
                    return {"word": w, "lemma": lemmas[0], "senses": senses}
        return {"word": w, "lemma": lemmas[0], "senses": senses}
