// Every chip the project has so far: its pins, how it is wired from NAND gates,
// and a plain JavaScript reference model that the tests (and the browser page)
// check the gates against.

import { Circuit } from '../sim/circuit.js';
import {
  not, and, or, xor, mux, dmux, not16, and16, or16, mux16, orWay, muxWay, dmuxWay,
} from './gates.js';
import { halfAdder, fullAdder, add, inc } from './arith.js';
import { alu, aluRef, ALU_OPS } from './alu.js';

const M = 0xffff;
const letters = 'abcdefgh'.split('');
const pick = (ins, n) => letters.slice(0, n).map((k) => ins[k]);

export const CHIPS = [
  // ---- logic ----
  {
    name: 'Nand', group: 'Logic', about: 'The one primitive. Everything else is built from it.',
    inputs: [['a', 1], ['b', 1]], outputs: [['out', 1]],
    build: (c, i) => ({ out: c.nand(i.a, i.b) }),
    ref: (i) => ({ out: 1 ^ (i.a & i.b) }),
  },
  {
    name: 'Not', group: 'Logic', about: 'NAND with both inputs tied together.',
    inputs: [['in', 1]], outputs: [['out', 1]],
    build: (c, i) => ({ out: not(c, i.in) }),
    ref: (i) => ({ out: i.in ^ 1 }),
  },
  {
    name: 'And', group: 'Logic', about: 'NAND followed by NOT.',
    inputs: [['a', 1], ['b', 1]], outputs: [['out', 1]],
    build: (c, i) => ({ out: and(c, i.a, i.b) }),
    ref: (i) => ({ out: i.a & i.b }),
  },
  {
    name: 'Or', group: 'Logic', about: 'De Morgan: NAND of the two inverted inputs.',
    inputs: [['a', 1], ['b', 1]], outputs: [['out', 1]],
    build: (c, i) => ({ out: or(c, i.a, i.b) }),
    ref: (i) => ({ out: i.a | i.b }),
  },
  {
    name: 'Xor', group: 'Logic', about: 'Four NANDs sharing one middle gate.',
    inputs: [['a', 1], ['b', 1]], outputs: [['out', 1]],
    build: (c, i) => ({ out: xor(c, i.a, i.b) }),
    ref: (i) => ({ out: i.a ^ i.b }),
  },
  {
    name: 'Mux', group: 'Logic', about: 'sel = 0 passes a, sel = 1 passes b.',
    inputs: [['a', 1], ['b', 1], ['sel', 1]], outputs: [['out', 1]],
    build: (c, i) => ({ out: mux(c, i.a, i.b, i.sel) }),
    ref: (i) => ({ out: i.sel ? i.b : i.a }),
  },
  {
    name: 'DMux', group: 'Logic', about: 'Sends the input to a (sel = 0) or b (sel = 1).',
    inputs: [['in', 1], ['sel', 1]], outputs: [['a', 1], ['b', 1]],
    build: (c, i) => { const [a, b] = dmux(c, i.in, i.sel); return { a, b }; },
    ref: (i) => ({ a: i.sel ? 0 : i.in, b: i.sel ? i.in : 0 }),
  },

  // ---- buses ----
  {
    name: 'Not16', group: 'Buses', about: '16 NOT gates side by side.',
    inputs: [['in', 16]], outputs: [['out', 16]],
    build: (c, i) => ({ out: not16(c, i.in) }),
    ref: (i) => ({ out: ~i.in & M }),
  },
  {
    name: 'And16', group: 'Buses', about: 'Bitwise AND of two 16-bit values.',
    inputs: [['a', 16], ['b', 16]], outputs: [['out', 16]],
    build: (c, i) => ({ out: and16(c, i.a, i.b) }),
    ref: (i) => ({ out: i.a & i.b }),
  },
  {
    name: 'Or16', group: 'Buses', about: 'Bitwise OR of two 16-bit values.',
    inputs: [['a', 16], ['b', 16]], outputs: [['out', 16]],
    build: (c, i) => ({ out: or16(c, i.a, i.b) }),
    ref: (i) => ({ out: i.a | i.b }),
  },
  {
    name: 'Mux16', group: 'Buses', about: 'Picks one of two 16-bit values.',
    inputs: [['a', 16], ['b', 16], ['sel', 1]], outputs: [['out', 16]],
    build: (c, i) => ({ out: mux16(c, i.a, i.b, i.sel) }),
    ref: (i) => ({ out: i.sel ? i.b : i.a }),
  },
  {
    name: 'Or8Way', group: 'Buses', about: '1 if any of the 8 input bits is 1 (balanced tree).',
    inputs: [['in', 8]], outputs: [['out', 1]],
    build: (c, i) => ({ out: orWay(c, i.in) }),
    ref: (i) => ({ out: i.in ? 1 : 0 }),
  },
  {
    name: 'Mux4Way16', group: 'Buses', about: 'Picks one of four 16-bit values.',
    inputs: [['a', 16], ['b', 16], ['c', 16], ['d', 16], ['sel', 2]], outputs: [['out', 16]],
    build: (c, i) => ({ out: muxWay(c, pick(i, 4), i.sel) }),
    ref: (i) => ({ out: i[letters[i.sel]] }),
  },
  {
    name: 'Mux8Way16', group: 'Buses', about: 'Picks one of eight 16-bit values.',
    inputs: [...letters.map((k) => [k, 16]), ['sel', 3]], outputs: [['out', 16]],
    build: (c, i) => ({ out: muxWay(c, pick(i, 8), i.sel) }),
    ref: (i) => ({ out: i[letters[i.sel]] }),
  },
  {
    name: 'DMux4Way', group: 'Buses', about: 'Sends the input to one of four outputs.',
    inputs: [['in', 1], ['sel', 2]], outputs: letters.slice(0, 4).map((k) => [k, 1]),
    build: (c, i) => Object.fromEntries(dmuxWay(c, i.in, i.sel).map((w, k) => [letters[k], w])),
    ref: (i) => Object.fromEntries(letters.slice(0, 4).map((k, n) => [k, n === i.sel ? i.in : 0])),
  },
  {
    name: 'DMux8Way', group: 'Buses', about: 'Sends the input to one of eight outputs.',
    inputs: [['in', 1], ['sel', 3]], outputs: letters.map((k) => [k, 1]),
    build: (c, i) => Object.fromEntries(dmuxWay(c, i.in, i.sel).map((w, k) => [letters[k], w])),
    ref: (i) => Object.fromEntries(letters.map((k, n) => [k, n === i.sel ? i.in : 0])),
  },

  // ---- arithmetic ----
  {
    name: 'HalfAdder', group: 'Arithmetic', about: 'Adds two bits: 5 NANDs.',
    inputs: [['a', 1], ['b', 1]], outputs: [['sum', 1], ['carry', 1]],
    build: (c, i) => halfAdder(c, i.a, i.b),
    ref: (i) => ({ sum: i.a ^ i.b, carry: i.a & i.b }),
  },
  {
    name: 'FullAdder', group: 'Arithmetic', about: 'Adds three bits: the classic 9-NAND circuit.',
    inputs: [['a', 1], ['b', 1], ['cin', 1]], outputs: [['sum', 1], ['carry', 1]],
    build: (c, i) => fullAdder(c, i.a, i.b, i.cin),
    ref: (i) => { const s = i.a + i.b + i.cin; return { sum: s & 1, carry: s >> 1 }; },
  },
  {
    name: 'Add16', group: 'Arithmetic', about: 'Ripple-carry adder: 16 full adders in a chain.',
    inputs: [['a', 16], ['b', 16], ['cin', 1]], outputs: [['out', 16], ['carry', 1]],
    build: (c, i) => { const r = add(c, i.a, i.b, i.cin); return { out: r.sum, carry: r.carry }; },
    ref: (i) => { const s = i.a + i.b + i.cin; return { out: s & M, carry: (s >>> 16) & 1 }; },
  },
  {
    name: 'Inc16', group: 'Arithmetic', about: 'Adds 1 with a chain of half adders.',
    inputs: [['in', 16]], outputs: [['out', 16]],
    build: (c, i) => ({ out: inc(c, i.in).sum }),
    ref: (i) => ({ out: (i.in + 1) & M }),
  },
  {
    name: 'ALU', group: 'Arithmetic', about: '16 operations picked by a 4-bit opcode, with zero/negative/carry/overflow flags.',
    inputs: [['a', 16], ['b', 16], ['op', 4]],
    outputs: [['out', 16], ['zero', 1], ['neg', 1], ['carry', 1], ['overflow', 1]],
    build: (c, i) => alu(c, i.a, i.b, i.op),
    ref: (i) => aluRef(i.a, i.b, i.op),
    opNames: ALU_OPS,
  },
];

export const chipByName = (name) => CHIPS.find((s) => s.name === name);

export function buildChip(spec) {
  const c = new Circuit(spec.name);
  const ins = {};
  for (const [name, width] of spec.inputs) ins[name] = c.input(name, width);
  const outs = spec.build(c, ins);
  for (const [name] of spec.outputs) {
    if (!(name in outs)) throw new Error(`${spec.name} did not produce output "${name}"`);
    c.output(name, outs[name]);
  }
  return c;
}

export { ALU_OPS };
