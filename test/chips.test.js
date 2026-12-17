import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHIPS, buildChip } from '../src/chips/index.js';
import { check } from '../src/sim/vectors.js';
import { Circuit, Simulator } from '../src/sim/circuit.js';

for (const spec of CHIPS) {
  test(`${spec.name} matches its reference model`, () => {
    const circuit = buildChip(spec);
    const r = check(spec, circuit, { random: 3000, seed: 42 });
    assert.equal(r.failed, 0, `${spec.name}: ${r.failed} of ${r.total} vectors failed, e.g. ${JSON.stringify(r.examples[0])}`);
    assert.ok(r.total > 0);
  });
}

test('every chip is made of NAND gates only', () => {
  for (const spec of CHIPS) {
    const c = buildChip(spec);
    // The netlist format can only express NAND triples; check it is well formed
    // and every gate reads wires that exist before it (so one pass settles it).
    assert.equal(c.gates.length % 3, 0);
    for (let i = 0; i < c.gates.length; i += 3) {
      const [a, b, out] = c.gates.slice(i, i + 3);
      assert.ok(a < out && b < out, `${spec.name}: gate ${i / 3} reads a later wire`);
    }
  }
});

test('known gate counts', () => {
  const count = (name) => buildChip(CHIPS.find((s) => s.name === name)).nandCount;
  assert.equal(count('Nand'), 1);
  assert.equal(count('Not'), 1);
  assert.equal(count('And'), 2);
  assert.equal(count('Or'), 3);
  assert.equal(count('Xor'), 4);
  assert.equal(count('HalfAdder'), 5);
  assert.equal(count('FullAdder'), 9);
  assert.equal(count('Add16'), 16 * 9);
});

test('ALU flags on edge cases', () => {
  const spec = CHIPS.find((s) => s.name === 'ALU');
  const sim = new Simulator(buildChip(spec));
  const op = (name) => spec.opNames.indexOf(name);

  // 0x7FFF + 1 overflows into the sign bit.
  assert.deepEqual(sim.eval({ a: 0x7fff, b: 1, op: op('ADD') }), { out: 0x8000, zero: 0, neg: 1, carry: 0, overflow: 1 });
  // 0xFFFF + 1 wraps to zero with a carry and no signed overflow (-1 + 1 = 0).
  assert.deepEqual(sim.eval({ a: 0xffff, b: 1, op: op('ADD') }), { out: 0, zero: 1, neg: 0, carry: 1, overflow: 0 });
  // 5 - 7 = -2; carry = 0 means a borrow happened.
  assert.deepEqual(sim.eval({ a: 5, b: 7, op: op('SUB') }), { out: 0xfffe, zero: 0, neg: 1, carry: 0, overflow: 0 });
  // NEG of the most negative number is itself, and overflows.
  assert.deepEqual(sim.eval({ a: 0x8000, b: 0, op: op('NEG') }), { out: 0x8000, zero: 0, neg: 1, carry: 0, overflow: 1 });
  // Arithmetic shift keeps the sign; the bit shifted out lands in carry.
  assert.deepEqual(sim.eval({ a: 0x8001, b: 0, op: op('SAR') }), { out: 0xc000, zero: 0, neg: 1, carry: 1, overflow: 0 });
});

test('simulator rejects unknown pins', () => {
  const c = new Circuit('t');
  c.output('out', c.nand(c.input('a'), c.input('b')));
  const sim = new Simulator(c);
  assert.throws(() => sim.set('nope', 1), /no input/);
  assert.equal(sim.eval({ a: 1, b: 1 }).out, 0);
});
