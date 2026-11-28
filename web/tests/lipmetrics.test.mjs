// Run: node --test web/tests
import test from "node:test";
import assert from "node:assert/strict";
import {summarize, countPeaks, pearson, smooth} from "../js/core/lipmetrics.js";

const FPS = 25;
// Speaking at `syl` syllables a second: mouth opens and closes with the voice.
function take({seconds = 10, syl = 4, depth = 0.06, base = 0.01, inSync = true, face = 1} = {}) {
  return Array.from({length: seconds * FPS}, (_, i) => {
    const t = i / FPS, wave = (1 - Math.cos(2 * Math.PI * syl * t)) / 2;
    const level = 0.2 + 0.6 * (inSync ? wave : (1 - Math.cos(2 * Math.PI * 1.3 * t + 1)) / 2);
    const seen = (i % 100) / 100 < face;
    return {t, open: seen ? base + depth * wave : null, jaw: seen ? wave * depth * 6 : null, level};
  });
}

test("helpers", () => {
  assert.equal(countPeaks([0, 1, 0, 1, 0, 1, 0], 0.5), 3);
  assert.equal(countPeaks([0, 0.1, 0, 0.1, 0], 0.5), 0);
  assert.ok(Math.abs(pearson([1, 2, 3, 4], [2, 4, 6, 8]) - 1) < 1e-9);
  assert.deepEqual(smooth([0, 3, 0], 1), [1.5, 1, 1.5]);
});

test("clear, in-sync reading measures well and gets the all-good tip", () => {
  const m = summarize(take(), {syllablesPerSec: 4});
  assert.ok(m.ok);
  assert.ok(m.sync > 0.8, `sync ${m.sync}`);
  assert.ok(m.movesPerSec > 3 && m.movesPerSec < 5, `moves ${m.movesPerSec}`);
  assert.ok(m.ratio > 0.8 && m.ratio < 1.2);
  assert.ok(m.range > 0.04);
  assert.equal(m.tips.length, 1);
  assert.match(m.tips[0], /Nothing to fix/);
  assert.ok(m.trace.length <= 160);
});

test("mumbling: closed mouth, little movement", () => {
  const m = summarize(take({depth: 0.008, base: 0.005}), {syllablesPerSec: 4});
  assert.ok(m.tips.some(t => /fairly closed/.test(t)));
  assert.ok(m.tips.some(t => /Little change/.test(t)));
});

test("too few moves for the syllable rate", () => {
  const m = summarize(take({syl: 1.5}), {syllablesPerSec: 4.5});
  assert.ok(m.ratio < 0.45, `ratio ${m.ratio}`);
  assert.ok(m.tips.some(t => /running together/.test(t)));
});

test("mouth out of step with voice", () => {
  const m = summarize(take({inSync: false}));
  assert.ok(m.sync < 0.15, `sync ${m.sync}`);
  assert.ok(m.tips.some(t => /didn't line up/.test(t)));
});

test("face out of frame", () => {
  assert.equal(summarize([]).ok, false);
  assert.equal(summarize(take({face: 0})).ok, false);
  const m = summarize(take({face: 0.4}), {syllablesPerSec: 4});
  assert.ok(m.faceRate < 0.6);
  assert.ok(m.tips.some(t => /out of frame/.test(t)));
});
