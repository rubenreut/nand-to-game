// Adders, built only from NAND.

import { TRUE } from '../sim/circuit.js';
import { not } from './gates.js';

// 5 NANDs: sum = a XOR b, carry = a AND b.
export const halfAdder = (c, a, b) => {
  const n = c.nand(a, b);
  const sum = c.nand(c.nand(a, n), c.nand(b, n));
  return { sum, carry: not(c, n) };
};

// The classic 9-NAND full adder.
export const fullAdder = (c, a, b, cin) => {
  const n1 = c.nand(a, b);
  const axb = c.nand(c.nand(a, n1), c.nand(b, n1));
  const n5 = c.nand(axb, cin);
  const sum = c.nand(c.nand(axb, n5), c.nand(cin, n5));
  const carry = c.nand(n1, n5);
  return { sum, carry };
};

// Ripple-carry adder for any width. Simple, small, and slow: the carry crosses
// every bit. (A faster carry-lookahead adder is on the roadmap.)
export const add = (c, a, b, cin) => {
  const sum = [];
  let carry = cin;
  for (let i = 0; i < a.length; i++) {
    const r = fullAdder(c, a[i], b[i], carry);
    sum.push(r.sum);
    carry = r.carry;
  }
  return { sum, carry };
};

// a + 1 with a chain of half adders.
export const inc = (c, a) => {
  const sum = [];
  let carry = TRUE;
  for (const w of a) {
    const r = halfAdder(c, w, carry);
    sum.push(r.sum);
    carry = r.carry;
  }
  return { sum, carry };
};
