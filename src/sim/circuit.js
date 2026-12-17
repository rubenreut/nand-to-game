// The only primitive in this project is a 2-input NAND gate.
// A Circuit is a netlist: numbered wires plus a flat list of NAND gates.
// Every chip in src/chips is a function that adds NAND gates to a Circuit.

export const FALSE = 0; // wire 0 is tied low
export const TRUE = 1;  // wire 1 is tied high

export class Circuit {
  constructor(name = 'circuit') {
    this.name = name;
    this.wireCount = 2;
    this.gates = [];          // flat triples: a, b, out
    this.inputs = new Map();  // name -> wire[] (least significant bit first)
    this.outputs = new Map(); // name -> wire[]
  }

  wire() {
    return this.wireCount++;
  }

  nand(a, b) {
    const out = this.wire();
    this.gates.push(a, b, out);
    return out;
  }

  // A 1-bit input returns a single wire, a wider input returns a bus (array of wires).
  input(name, width = 1) {
    const bus = Array.from({ length: width }, () => this.wire());
    this.inputs.set(name, bus);
    return width === 1 ? bus[0] : bus;
  }

  output(name, wires) {
    this.outputs.set(name, Array.isArray(wires) ? wires : [wires]);
  }

  get nandCount() {
    return this.gates.length / 3;
  }

  // Longest chain of NAND gates from any input to any output (the critical path).
  depth() {
    const depth = new Int32Array(this.wireCount);
    const g = this.gates;
    for (let i = 0; i < g.length; i += 3) {
      depth[g[i + 2]] = 1 + Math.max(depth[g[i]], depth[g[i + 1]]);
    }
    let max = 0;
    for (const bus of this.outputs.values()) for (const w of bus) max = Math.max(max, depth[w]);
    return max;
  }
}

// Gates are added in construction order, and a gate can only use wires that
// already exist, so for combinational logic one pass in order settles every wire.
export class Simulator {
  constructor(circuit) {
    this.circuit = circuit;
    this.gates = Int32Array.from(circuit.gates);
    this.values = new Uint8Array(circuit.wireCount);
    this.values[TRUE] = 1;
  }

  set(name, value) {
    const bus = this.circuit.inputs.get(name);
    if (!bus) throw new Error(`${this.circuit.name} has no input "${name}"`);
    const v = Number(value);
    for (let i = 0; i < bus.length; i++) this.values[bus[i]] = (v >>> i) & 1;
    return this;
  }

  setAll(inputs) {
    for (const [name, value] of Object.entries(inputs)) this.set(name, value);
    return this;
  }

  run() {
    const g = this.gates;
    const v = this.values;
    for (let i = 0; i < g.length; i += 3) v[g[i + 2]] = 1 ^ (v[g[i]] & v[g[i + 1]]);
    return this;
  }

  get(name) {
    const bus = this.circuit.outputs.get(name) ?? this.circuit.inputs.get(name);
    if (!bus) throw new Error(`${this.circuit.name} has no pin "${name}"`);
    let out = 0;
    for (let i = 0; i < bus.length; i++) out |= this.values[bus[i]] << i;
    return out >>> 0;
  }

  getAll() {
    const out = {};
    for (const name of this.circuit.outputs.keys()) out[name] = this.get(name);
    return out;
  }

  // Convenience: set inputs, settle, read every output.
  eval(inputs) {
    return this.setAll(inputs).run().getAll();
  }
}
