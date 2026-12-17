# nand-to-game

A computer built in software from a single kind of logic gate, the 2-input NAND,
all the way up to a game that runs on it. Every chip is a netlist of NAND gates;
nothing above the gate level is allowed to "cheat" with JavaScript arithmetic.

**Status: milestone 2 of 8 done.** The gate library and a 16-bit ALU work, are
tested exhaustively or against thousands of vectors, and can be explored in the
browser. Memory, the CPU, the assembler, the compiler, the OS and the game are next.

## Run it

Needs Node.js 20 or newer. There are no dependencies, so there is nothing to install.

```sh
npm test        # checks every chip against its JavaScript reference model
npm start       # browser explorer at http://127.0.0.1:4280
npm run stats   # NAND count and critical-path depth of every chip
```

## What is in the browser explorer

- Every chip, with its NAND count and depth (longest gate chain).
- Flip input bits and watch the outputs update, simulated gate by gate.
- A gate diagram for small chips, with every wire coloured by its current value.
- A button that runs the chip against its reference model in the page.

## How it works

- `src/sim/circuit.js`: the whole primitive layer. A `Circuit` holds numbered
  wires and a flat list of NAND gates. A gate can only read wires that already
  exist, so for combinational logic a single pass in order settles every wire.
- `src/chips/`: chips are plain functions that add NAND gates to a circuit:
  `gates.js` (Not, And, Or, Xor, Mux, DMux and their 16-bit and multi-way forms),
  `arith.js` (half adder, 9-NAND full adder, ripple-carry adder, incrementer),
  `alu.js` (the ALU, see [docs/ALU.md](docs/ALU.md)).
- `src/chips/index.js`: the chip list. Each entry has its pins, its gate wiring and
  a plain JavaScript reference model.
- `src/sim/vectors.js`: test vectors. Chips with up to 14 input bits are tested on
  every input; wider chips get every combination of edge values (0, 1, all ones,
  the sign bit...) crossed with every value of their control inputs, plus seeded
  random vectors.

## Chips so far

| Chip | NANDs | Depth |
| --- | ---: | ---: |
| Not / And / Or / Xor | 1 / 2 / 3 / 4 | 1 / 2 / 2 / 3 |
| Mux / DMux | 4 / 5 | 3 / 3 |
| FullAdder | 9 | 6 |
| Add16 (ripple carry) | 144 | 36 |
| Inc16 | 80 | 33 |
| ALU (16 ops, 4 flags) | 1,714 | 70 |

## Roadmap

1. **Gates and buses** (done)
2. **Arithmetic and the ALU** (done)
3. **Memory.** A clock, and a flip-flop made from NAND gates. That needs feedback
   loops, so the simulator has to learn to settle circuits with cycles. Then
   registers, a program counter and RAM. A carry-lookahead adder to cut the ALU's depth.
4. **CPU.** A 16-bit instruction set of my own, wired from the chips above. A fast
   instruction-level emulator next to the gate-level one, checked against each
   other cycle by cycle.
5. **Assembler.** Text to machine code, with labels and useful error messages.
6. **Compiler.** A small high-level language compiled down to that assembly.
7. **Operating system.** Software multiply and divide, memory allocation, strings,
   and drivers for a memory-mapped screen and keyboard.
8. **Game.** A game written in the language, running on the emulated CPU in the
   browser, with recorded playthroughs replayed in Playwright and compared
   against reference screens.

## License

MIT, see [LICENSE](LICENSE).
