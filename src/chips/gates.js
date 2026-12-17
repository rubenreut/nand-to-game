// Basic logic, built only from NAND. Buses are arrays of wires, least significant bit first.

export const not = (c, a) => c.nand(a, a);

export const and = (c, a, b) => not(c, c.nand(a, b));

export const or = (c, a, b) => c.nand(not(c, a), not(c, b));

export const nor = (c, a, b) => not(c, or(c, a, b));

// 4 NANDs: the shared NAND feeds both halves.
export const xor = (c, a, b) => {
  const n = c.nand(a, b);
  return c.nand(c.nand(a, n), c.nand(b, n));
};

// sel = 0 picks a, sel = 1 picks b.
export const mux = (c, a, b, sel) => c.nand(c.nand(a, not(c, sel)), c.nand(b, sel));

// Routes x to a (sel = 0) or b (sel = 1); the other output is 0.
export const dmux = (c, x, sel) => [and(c, x, not(c, sel)), and(c, x, sel)];

// ---- buses ----

export const not16 = (c, a) => a.map((w) => not(c, w));
export const and16 = (c, a, b) => a.map((w, i) => and(c, w, b[i]));
export const or16 = (c, a, b) => a.map((w, i) => or(c, w, b[i]));
export const xor16 = (c, a, b) => a.map((w, i) => xor(c, w, b[i]));
export const nand16 = (c, a, b) => a.map((w, i) => c.nand(w, b[i]));
export const nor16 = (c, a, b) => a.map((w, i) => nor(c, w, b[i]));
export const mux16 = (c, a, b, sel) => a.map((w, i) => mux(c, w, b[i], sel));

// OR of every wire in a bus, as a balanced tree (log depth).
export const orWay = (c, bus) => {
  let level = bus.slice();
  while (level.length > 1) {
    const next = [];
    for (let i = 0; i < level.length; i += 2) {
      next.push(i + 1 < level.length ? or(c, level[i], level[i + 1]) : level[i]);
    }
    level = next;
  }
  return level[0];
};

// Picks buses[sel] for any power-of-two number of buses; sel is a bus, LSB first.
export const muxWay = (c, buses, sel) => {
  let level = buses;
  for (const s of sel) {
    const next = [];
    for (let i = 0; i < level.length; i += 2) next.push(mux16(c, level[i], level[i + 1], s));
    level = next;
  }
  return level[0];
};

// Routes x to outputs[sel]; every other output is 0.
export const dmuxWay = (c, x, sel) => {
  let outs = [x];
  for (let k = sel.length - 1; k >= 0; k--) {
    outs = outs.flatMap((o) => dmux(c, o, sel[k]));
  }
  return outs;
};
