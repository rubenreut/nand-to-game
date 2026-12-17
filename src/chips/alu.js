// A 16-bit ALU built only from NAND.
//
// One 4-bit opcode picks the operation. Five of the sixteen operations share a
// single adder: the opcode is decoded into control lines that zero or invert
// the adder's inputs (x, y) and set its carry-in, so SUB, INC, DEC and NEG cost
// no extra adders. See docs/ALU.md for the full table.

import { FALSE, TRUE } from '../sim/circuit.js';
import {
  not, and, or, xor, mux16, and16, or16, xor16, not16, nand16, nor16, orWay, muxWay, dmuxWay,
} from './gates.js';
import { add } from './arith.js';

export const ALU_OPS = [
  'ADD', 'SUB', 'AND', 'OR', 'XOR', 'NOT', 'INC', 'DEC',
  'NEG', 'PASSA', 'PASSB', 'SHL', 'SHR', 'SAR', 'NAND', 'NOR',
];

const orMany = (c, wires) => wires.reduce((acc, w) => or(c, acc, w));

export const alu = (c, a, b, op) => {
  const is = dmuxWay(c, TRUE, op); // one-hot decode: is[k] = 1 when op === k
  const [ADD, SUB, , , , , INC, DEC, NEG, , , SHL, SHR, SAR] = is;

  // Control lines for the shared adder.
  const zx = NEG;                   // x = 0
  const yFromA = NEG;               // y source = a instead of b
  const zy = or(c, INC, DEC);       // y = 0
  const ny = orMany(c, [SUB, DEC, NEG]); // y = NOT y
  const cin = orMany(c, [SUB, INC, NEG]);

  const notZx = not(c, zx);
  const x = a.map((w) => and(c, w, notZx));
  const notZy = not(c, zy);
  const y = mux16(c, b, a, yFromA).map((w) => xor(c, and(c, w, notZy), ny));
  const { sum, carry: adderCarry } = add(c, x, y, cin);

  // Signed overflow: x and y have the same sign, the sum's sign differs.
  const sameSign = not(c, xor(c, x[15], y[15]));
  const adderOverflow = and(c, sameSign, xor(c, sum[15], x[15]));

  const shl = [FALSE, ...a.slice(0, 15)];
  const shr = [...a.slice(1), FALSE];
  const sar = [...a.slice(1), a[15]];

  const results = [
    sum, sum, and16(c, a, b), or16(c, a, b),
    xor16(c, a, b), not16(c, a), sum, sum,
    sum, a, b, shl,
    shr, sar, nand16(c, a, b), nor16(c, a, b),
  ];
  const out = muxWay(c, results, op);

  const isArith = orMany(c, [ADD, SUB, INC, DEC, NEG]);
  const carry = orMany(c, [
    and(c, isArith, adderCarry),
    and(c, SHL, a[15]),
    and(c, or(c, SHR, SAR), a[0]),
  ]);

  return {
    out,
    zero: not(c, orWay(c, out)),
    neg: out[15],
    carry,
    overflow: and(c, isArith, adderOverflow),
  };
};

// Plain JavaScript model of the same ALU. Tests check the gates against it.
export function aluRef(a, b, op) {
  const M = 0xffff;
  let x = a, y = b, cin = 0, arith = true;
  switch (op) {
    case 0: break;                              // ADD
    case 1: y = ~b & M; cin = 1; break;         // SUB = a + NOT b + 1
    case 6: y = 0; cin = 1; break;              // INC
    case 7: y = M; break;                       // DEC = a + 0xFFFF
    case 8: x = 0; y = ~a & M; cin = 1; break;  // NEG = 0 + NOT a + 1
    default: arith = false;
  }
  let out, carry = 0, overflow = 0;
  if (arith) {
    const s = x + y + cin;
    out = s & M;
    carry = (s >>> 16) & 1;
    overflow = (~(x ^ y) & (x ^ out) & 0x8000) ? 1 : 0;
  } else {
    switch (op) {
      case 2: out = a & b; break;
      case 3: out = a | b; break;
      case 4: out = a ^ b; break;
      case 5: out = ~a & M; break;
      case 9: out = a; break;
      case 10: out = b; break;
      case 11: out = (a << 1) & M; carry = a >>> 15; break;
      case 12: out = a >>> 1; carry = a & 1; break;
      case 13: out = (a >>> 1) | (a & 0x8000); carry = a & 1; break;
      case 14: out = ~(a & b) & M; break;
      case 15: out = ~(a | b) & M; break;
    }
  }
  return { out, zero: out === 0 ? 1 : 0, neg: out >>> 15, carry, overflow };
}
