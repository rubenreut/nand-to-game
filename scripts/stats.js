// Prints every chip with its NAND count and critical-path depth.
import { CHIPS, buildChip } from '../src/chips/index.js';

const rows = CHIPS.map((spec) => {
  const c = buildChip(spec);
  return { chip: spec.name, group: spec.group, nands: c.nandCount, depth: c.depth() };
});
const pad = (s, n) => String(s).padEnd(n);
console.log(pad('chip', 12) + pad('group', 12) + pad('NANDs', 8) + 'depth');
for (const r of rows) console.log(pad(r.chip, 12) + pad(r.group, 12) + pad(r.nands, 8) + r.depth);
