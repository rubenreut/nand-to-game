# The ALU

Inputs: `a` and `b` (16 bits each) and `op` (4 bits). Outputs: `out` (16 bits)
and four flags.

| op | name | out | carry |
| ---: | --- | --- | --- |
| 0 | ADD | a + b | carry out of bit 15 |
| 1 | SUB | a - b (a + NOT b + 1) | 1 = no borrow |
| 2 | AND | a AND b | 0 |
| 3 | OR | a OR b | 0 |
| 4 | XOR | a XOR b | 0 |
| 5 | NOT | NOT a | 0 |
| 6 | INC | a + 1 | carry out of bit 15 |
| 7 | DEC | a - 1 (a + 0xFFFF) | 1 unless a was 0 |
| 8 | NEG | -a (0 + NOT a + 1) | carry out of bit 15 |
| 9 | PASSA | a | 0 |
| 10 | PASSB | b | 0 |
| 11 | SHL | a shifted left one place | the bit shifted out (a[15]) |
| 12 | SHR | a shifted right, 0 shifted in | the bit shifted out (a[0]) |
| 13 | SAR | a shifted right, sign bit kept | the bit shifted out (a[0]) |
| 14 | NAND | NOT (a AND b) | 0 |
| 15 | NOR | NOT (a OR b) | 0 |

Flags: `zero` (out is 0), `neg` (bit 15 of out), `carry` (table above) and
`overflow` (signed overflow; only the five adder operations can set it).

## One adder, five operations

ADD, SUB, INC, DEC and NEG all go through the same ripple-carry adder. The
opcode is decoded into one-hot lines, and those drive five control signals:

| signal | effect | set by |
| --- | --- | --- |
| zx | adder x input = 0 instead of a | NEG |
| yFromA | adder y input starts from a instead of b | NEG |
| zy | adder y input = 0 | INC, DEC |
| ny | adder y input inverted | SUB, DEC, NEG |
| cin | adder carry-in = 1 | SUB, INC, NEG |

All sixteen results are computed in parallel and a 16-way multiplexer picks one
with `op`.
