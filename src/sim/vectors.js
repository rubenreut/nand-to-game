// Test vectors for any chip spec, shared by the test suite and the browser page.
// Small chips are tested exhaustively. Wider chips get every combination of
// edge values (0, 1, all ones, sign bit...) crossed with every value of their
// small control inputs, plus seeded random vectors.

import { Simulator } from './circuit.js';

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const maxOf = (w) => (w >= 32 ? 0xffffffff : (1 << w) - 1) >>> 0;

function edgeValues(width) {
  const max = maxOf(width);
  if (width <= 4) return Array.from({ length: max + 1 }, (_, v) => v);
  const msb = 2 ** (width - 1);
  return [...new Set([0, 1, max, msb, msb - 1, max - 1, 0x5555 & max, 0xaaaa & max])];
}

function* cross(lists, names) {
  const idx = new Array(lists.length).fill(0);
  while (true) {
    yield Object.fromEntries(names.map((n, k) => [n, lists[k][idx[k]]]));
    let k = 0;
    while (k < lists.length && ++idx[k] === lists[k].length) idx[k++] = 0;
    if (k === lists.length) return;
  }
}

export function* vectors(spec, { random = 2000, seed = 1 } = {}) {
  const names = spec.inputs.map(([n]) => n);
  const widths = spec.inputs.map(([, w]) => w);
  const totalBits = widths.reduce((a, b) => a + b, 0);

  if (totalBits <= 14) {
    yield* cross(widths.map((w) => Array.from({ length: maxOf(w) + 1 }, (_, v) => v)), names);
    return;
  }

  const edgeLists = widths.map(edgeValues);
  const combos = edgeLists.reduce((p, l) => p * l.length, 1);
  if (combos <= 20000) yield* cross(edgeLists, names);

  const rand = mulberry32(seed);
  for (let n = 0; n < random; n++) {
    yield Object.fromEntries(names.map((name, k) => {
      const w = widths[k];
      const edges = edgeLists[k];
      const v = rand() < 0.25 ? edges[Math.floor(rand() * edges.length)] : Math.floor(rand() * (maxOf(w) + 1));
      return [name, v >>> 0];
    }));
  }
}

// Runs every vector through the gates and the reference model.
export function check(spec, circuit, opts) {
  const sim = new Simulator(circuit);
  let passed = 0;
  let failed = 0;
  const examples = []; // the first few failures, for error messages
  for (const inputs of vectors(spec, opts)) {
    const got = sim.eval(inputs);
    const expected = spec.ref(inputs);
    const bad = spec.outputs.some(([name]) => got[name] !== expected[name] >>> 0);
    if (!bad) passed++;
    else if (failed++ < 10) examples.push({ inputs, expected, got });
  }
  return { passed, failed, total: passed + failed, examples };
}
