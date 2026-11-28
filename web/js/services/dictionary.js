/* Word meanings: the piece's own glossary first, then the API (WordNet). */

export function createDictionary(api) {
  const cache = new Map();
  return {
    /** Resolves to {source: "glossary" | "wordnet", senses: [{pos, definition}]}. */
    async define(word, piece) {
      if (piece.gloss[word]) return {source: "glossary", senses: [{pos: "", definition: piece.gloss[word]}]};
      if (!cache.has(word)) cache.set(word, api.get("/v1/define?w=" + encodeURIComponent(word)).catch(e => { cache.delete(word); throw e; }));
      const d = await cache.get(word);
      return {source: "wordnet", senses: d.senses.slice(0, 3)};
    },
  };
}
