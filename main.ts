// Fastest Bulk IBAN Checksum Validator in Node (make.fun).
//
// One pass over the input bytes: no split, no regex, no BigInt,
// no per-line allocation. A single byte table classifies each
// byte and carries its value: digits 0..9, letters 110..135
// (100 + the IBAN letter value A=10 .. Z=35), space -1,
// newline -2, everything else -3. Spaces are skipped and a-z
// upper-cased as bytes arrive; the mod-97 remainder accumulates
// over the body (characters 5..end) first and is combined with
// the first four characters at the newline, which is where the
// rearrangement puts them. A line that is already decided (bad
// leading letters, a letter in the check digits, junk inside,
// or over 34 characters) is skipped to its newline with
// Buffer.indexOf, a native memchr. Answers are written as bytes
// into one preallocated buffer and flushed with one write.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Graded runs mount one case at /input/<id>.in; the local process
// driver hands the directories over through the environment.
const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir).find((f) => f.endsWith('.in'));
const buf = readFileSync(inDir + '/' + name);
const len = buf.length;

// Bytes >= 128 (UTF-8 lead or continuation bytes of a non-ASCII
// letter) stay -3: such a character is never a leading ASCII
// letter and never matches the pattern, so its line is decided
// as soon as one appears. Tab and CR are junk too: the only
// whitespace stripped is the space character.
const T = new Int16Array(256).fill(-3);
T[32] = -1; // space
T[10] = -2; // LF ends a line
for (let d = 0; d <= 9; d++) T[48 + d] = d;
for (let l = 0; l < 26; l++) {
  T[65 + l] = 110 + l; // A-Z
  T[97 + l] = 110 + l; // a-z, same value
}

// One answer is at most 11 bytes ("XX INVALID\n"); start with a
// buffer the size of the input and double it if a test of mostly
// empty lines outgrows that.
let out = Buffer.allocUnsafe(Math.max(1024, len));
let o = 0;

let n = 0; // non-space characters seen on this line
let c0 = 88; // 'X'
let c1 = 88;
let ccOk = false; // first two characters are both ASCII letters
let head = 0; // first four characters as a digit-string value
let rem = 0; // body digit-string value, reduced mod 97 when big
let bad = false; // pattern already broken on this line

function emit() {
  if (o + 11 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2);
    out.copy(bigger, 0, 0, o);
    out = bigger;
  }
  out[o] = ccOk ? c0 : 88;
  out[o + 1] = ccOk ? c1 : 88;
  out[o + 2] = 32; // space
  // Valid: pattern held, 15..34 characters, and the rearranged
  // number is 1 mod 97. The head is always 6 digits (two letters
  // then two check digits), so body * 10^6 + head, and
  // 10^6 mod 97 = 27.
  const valid =
    ccOk &&
    !bad &&
    n >= 15 &&
    n <= 34 &&
    ((rem % 97) * 27 + head) % 97 === 1;
  if (valid) {
    out[o + 3] = 86; // V
    out[o + 4] = 65; // A
    out[o + 5] = 76; // L
    out[o + 6] = 73; // I
    out[o + 7] = 68; // D
    out[o + 8] = 10; // LF
    o += 9;
  } else {
    out[o + 3] = 73; // I
    out[o + 4] = 78; // N
    out[o + 5] = 86; // V
    out[o + 6] = 65; // A
    out[o + 7] = 76; // L
    out[o + 8] = 73; // I
    out[o + 9] = 68; // D
    out[o + 10] = 10; // LF
    o += 11;
  }
  n = 0;
  c0 = 88;
  c1 = 88;
  ccOk = false;
  head = 0;
  rem = 0;
  bad = false;
}

for (let i = 0; i < len; i++) {
  const b = buf[i];
  const t = T[b];
  if (t >= 0) {
    // Letter (t >= 110) or digit (t <= 9). Body characters are
    // the common case, so they are tested first.
    n++;
    if (n > 4) {
      if (n > 34) {
        bad = true;
        const e = buf.indexOf(10, i);
        i = e < 0 ? len : e - 1;
      } else if (t >= 110) {
        rem = rem * 100 + (t - 100);
        if (rem > 1e13) rem %= 97;
      } else {
        rem = rem * 10 + t;
        if (rem > 1e13) rem %= 97;
      }
    } else if (n === 1) {
      if (t >= 110) {
        c0 = b >= 97 ? b - 32 : b;
        head = t - 100;
      } else {
        // A digit first: fewer than two leading letters.
        bad = true;
        const e = buf.indexOf(10, i);
        i = e < 0 ? len : e - 1;
      }
    } else if (n === 2) {
      if (t >= 110) {
        c1 = b >= 97 ? b - 32 : b;
        ccOk = true;
        head = head * 100 + (t - 100);
      } else {
        bad = true;
        const e = buf.indexOf(10, i);
        i = e < 0 ? len : e - 1;
      }
    } else if (t >= 110) {
      // A letter in the check digits decides the line.
      bad = true;
      const e = buf.indexOf(10, i);
      i = e < 0 ? len : e - 1;
    } else {
      // Check digits append one digit each, unlike the letters.
      head = head * 10 + t;
    }
  } else if (t === -2) {
    // LF: one answer per line, empty lines included.
    emit();
  } else if (t === -3) {
    // Junk decides the line; among the first two characters it
    // also forces XX.
    n++;
    if (n <= 2) ccOk = false;
    bad = true;
    const e = buf.indexOf(10, i);
    i = e < 0 ? len : e - 1;
  }
  // t === -1: space, stripped wherever it appears.
}

// The tests end every line with LF, the last one too; if a file
// ever lacks it, the pending line still gets its answer.
if (len > 0 && buf[len - 1] !== 10) emit();

writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out.subarray(0, o));
