import { CHIPS, buildChip } from '../src/chips/index.js';
import { Simulator } from '../src/sim/circuit.js';
import { check } from '../src/sim/vectors.js';

const MILESTONES = [
  ['Gates', true], ['ALU', true], ['Memory', false], ['CPU', false],
  ['Assembler', false], ['Compiler', false], ['OS', false], ['Game', false],
];
const DRAW_LIMIT = 90; // biggest chip (in NANDs) the gate view will draw

const $ = (sel) => document.querySelector(sel);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};

const circuits = new Map();
const circuitFor = (spec) => {
  if (!circuits.has(spec.name)) circuits.set(spec.name, buildChip(spec));
  return circuits.get(spec.name);
};

const DEFAULTS = { ALU: { a: 12, b: 5, op: 1 }, Add16: { a: 1234, b: 4321 }, Mux: { b: 1, sel: 1 } };

const state = { spec: null, sim: null, inputs: {} };

function hex(v, width) {
  return '0x' + v.toString(16).toUpperCase().padStart(Math.ceil(width / 4), '0');
}

function readout(v, width) {
  if (width === 1) return String(v);
  if (width < 16) return `${v}`;
  const signed = v & 0x8000 ? v - 0x10000 : v;
  return `${hex(v, width)} · ${v}${signed < 0 ? ` · signed ${signed}` : ''}`;
}

function bitRow(value, width, onFlip) {
  const row = el('div', { className: 'bits' });
  for (let i = width - 1; i >= 0; i--) {
    const on = (value >>> i) & 1;
    const bit = el(onFlip ? 'button' : 'span', {
      className: `bit ${on ? 'on' : 'off'}${i % 4 === 0 && i > 0 ? ' nibble' : ''}`,
      textContent: on,
      title: `bit ${i}`,
    });
    if (onFlip) {
      bit.type = 'button';
      bit.setAttribute('aria-label', `bit ${i}, ${on ? 'on' : 'off'}`);
      bit.onclick = () => onFlip(value ^ (1 << i));
    }
    row.append(bit);
  }
  return row;
}

// One labelled pin; wide pins get a hex / decimal readout under their bits.
function pinRow(name, control, width, value) {
  const body = el('div', { className: 'pin-body' }, control);
  if (width > 1 && control.tagName !== 'SELECT') body.append(el('div', { className: 'pin-value', textContent: readout(value, width) }));
  return el('div', { className: 'pin' }, el('span', { className: 'pin-name', textContent: name }), body);
}

function renderRoadmap() {
  $('#roadmap').replaceChildren(...MILESTONES.map(([name, done]) =>
    el('li', { className: done ? 'done' : '', textContent: name })));
}

function renderSidebar() {
  const nav = $('#chips');
  nav.replaceChildren();
  let group = null;
  for (const spec of CHIPS) {
    if (spec.group !== group) {
      group = spec.group;
      nav.append(el('h3', { textContent: group }));
    }
    const link = el('button', { type: 'button', className: 'chip-link' },
      el('span', { textContent: spec.name }),
      el('span', { className: 'count', textContent: circuitFor(spec).nandCount.toLocaleString() }));
    link.dataset.name = spec.name;
    link.onclick = () => { location.hash = spec.name; };
    nav.append(link);
  }
}

function select(name) {
  const spec = CHIPS.find((s) => s.name === name) ?? CHIPS.find((s) => s.name === 'ALU');
  const circuit = circuitFor(spec);
  state.spec = spec;
  state.sim = new Simulator(circuit);
  state.inputs = Object.fromEntries(spec.inputs.map(([n]) => [n, DEFAULTS[spec.name]?.[n] ?? 0]));

  document.querySelectorAll('.chip-link').forEach((b) => b.classList.toggle('active', b.dataset.name === spec.name));
  $('#chip-name').textContent = spec.name;
  $('#chip-about').textContent = spec.about;
  $('#stat-nands').textContent = circuit.nandCount.toLocaleString();
  $('#stat-depth').textContent = circuit.depth();
  $('#check-result').textContent = '';
  $('#check-result').className = '';
  update();
}

function update() {
  const { spec, sim } = state;
  const outputs = sim.eval(state.inputs);

  $('#inputs').replaceChildren(...spec.inputs.map(([name, width]) => {
    const set = (v) => { state.inputs[name] = v >>> 0; update(); };
    const value = state.inputs[name];
    let control;
    if (spec.opNames && name === 'op') {
      control = el('select', { ariaLabel: 'operation' },
        ...spec.opNames.map((op, k) => el('option', { value: k, textContent: `${k} · ${op}`, selected: k === value })));
      control.onchange = () => set(Number(control.value));
    } else {
      control = bitRow(value, width, set);
    }
    return pinRow(name, control, width, value);
  }));

  $('#outputs').replaceChildren(...spec.outputs.map(([name, width]) =>
    pinRow(name, bitRow(outputs[name], width), width, outputs[name])));

  drawGates(sim);
}

function runCheck() {
  const { spec } = state;
  const t0 = performance.now();
  const r = check(spec, circuitFor(spec), { random: 3000, seed: 7 });
  const ms = Math.round(performance.now() - t0);
  const result = $('#check-result');
  result.className = r.failed ? 'bad' : 'good';
  result.textContent = r.failed
    ? `${r.failed} of ${r.total} vectors differ from the reference model`
    : `${r.total.toLocaleString()} of ${r.total.toLocaleString()} vectors match the reference model (${ms} ms)`;
}

// Lays NAND gates out in columns by depth and colours every wire by its value.
function drawGates(sim) {
  const svg = $('#gates');
  const circuit = sim.circuit;
  const values = sim.values;
  if (circuit.nandCount > DRAW_LIMIT) {
    $('#gate-hint').textContent = `${circuit.nandCount.toLocaleString()} gates is too many to draw. Pick a smaller chip to see its wiring.`;
    svg.setAttribute('width', 0);
    svg.setAttribute('height', 0);
    svg.innerHTML = '';
    return;
  }
  $('#gate-hint').textContent = 'green wires carry 1';

  const g = circuit.gates;
  const colGap = 120, rowGap = 40, x0 = 90, y0 = 30;
  const pos = new Map();
  const level = new Int32Array(circuit.wireCount);
  const pins = [];
  for (const [name, bus] of circuit.inputs) {
    bus.forEach((w, i) => pins.push({ w, label: bus.length > 1 ? `${name}[${i}]` : name }));
  }
  const used = new Set();
  for (let i = 0; i < g.length; i += 3) { used.add(g[i]); used.add(g[i + 1]); }
  if (used.has(0)) pins.push({ w: 0, label: 'const 0' });
  if (used.has(1)) pins.push({ w: 1, label: 'const 1' });
  pins.forEach((p, k) => pos.set(p.w, { x: x0, y: y0 + k * rowGap }));

  const rows = [pins.length];
  const nodes = [];
  for (let i = 0; i < g.length; i += 3) {
    const [a, b, o] = [g[i], g[i + 1], g[i + 2]];
    const L = 1 + Math.max(level[a], level[b]);
    level[o] = L;
    const r = rows[L] ?? 0;
    rows[L] = r + 1;
    const p = { x: x0 + L * colGap, y: y0 + r * rowGap };
    pos.set(o, p);
    nodes.push({ a, b, o, p });
  }
  const outs = [];
  for (const [name, bus] of circuit.outputs) {
    bus.forEach((w, i) => outs.push({ w, label: bus.length > 1 ? `${name}[${i}]` : name }));
  }
  const outX = x0 + rows.length * colGap;
  const maxRows = Math.max(...rows.map((r) => r ?? 0), outs.length);
  const width = outX + 110;
  const height = y0 + maxRows * rowGap;

  const wire = (from, tx, ty, w) => {
    const f = pos.get(from);
    const sx = f.x + 16;
    const mid = (sx + tx) / 2;
    return `<path class="wire ${values[w] ? 'on' : ''}" d="M${sx},${f.y} C${mid},${f.y} ${mid},${ty} ${tx},${ty}"/>`;
  };

  let s = '';
  for (const n of nodes) {
    s += wire(n.a, n.p.x - 14, n.p.y - 7, n.a);
    s += wire(n.b, n.p.x - 14, n.p.y + 7, n.b);
  }
  outs.forEach((o, k) => { s += wire(o.w, outX - 8, y0 + k * rowGap, o.w); });
  for (const p of pins) {
    const { x, y } = pos.get(p.w);
    s += `<circle class="pin-dot ${values[p.w] ? 'on' : ''}" cx="${x + 8}" cy="${y}" r="6"/>`;
    s += `<text class="label" x="${x - 2}" y="${y + 4}" text-anchor="end">${p.label}</text>`;
  }
  for (const n of nodes) {
    const { x, y } = n.p;
    s += `<path class="gate ${values[n.o] ? 'on' : ''}" d="M${x - 14},${y - 12} h12 a12,12 0 0 1 0,24 h-12 z"/>`;
    s += `<circle class="bubble" cx="${x + 13}" cy="${y}" r="3"/>`;
  }
  outs.forEach((o, k) => {
    const y = y0 + k * rowGap;
    s += `<circle class="pin-dot ${values[o.w] ? 'on' : ''}" cx="${outX}" cy="${y}" r="6"/>`;
    s += `<text class="label" x="${outX + 12}" y="${y + 4}">${o.label}</text>`;
  });
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.innerHTML = s;
}

renderRoadmap();
renderSidebar();
$('#run-check').onclick = runCheck;
window.addEventListener('hashchange', () => select(decodeURIComponent(location.hash.slice(1))));
select(decodeURIComponent(location.hash.slice(1)) || 'ALU');
