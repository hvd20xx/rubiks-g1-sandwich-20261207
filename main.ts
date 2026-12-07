import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FACES = 'URFDLB';
const CORNER_FACELET: readonly [number, number, number][] = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
const EDGE_FACELET: readonly [number, number][] = [
  [5, 10], [7, 19], [3, 37], [1, 46],
  [32, 16], [28, 25], [30, 43], [34, 52],
  [23, 12], [21, 41], [50, 39], [48, 14],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

interface Cubie {
  cp: Int8Array;
  co: Int8Array;
  ep: Int8Array;
  eo: Int8Array;
}

function idCubie(): Cubie {
  return {
    cp: Int8Array.from([0, 1, 2, 3, 4, 5, 6, 7]),
    co: new Int8Array(8),
    ep: Int8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
    eo: new Int8Array(12),
  };
}

const BASIC: Cubie[] = [
  { cp: Int8Array.from([3, 0, 1, 2, 4, 5, 6, 7]), co: new Int8Array(8), ep: Int8Array.from([3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11]), eo: new Int8Array(12) },
  { cp: Int8Array.from([4, 1, 2, 0, 7, 5, 6, 3]), co: Int8Array.from([2, 0, 0, 1, 1, 0, 0, 2]), ep: Int8Array.from([8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0]), eo: new Int8Array(12) },
  { cp: Int8Array.from([1, 5, 2, 3, 0, 4, 6, 7]), co: Int8Array.from([1, 2, 0, 0, 2, 1, 0, 0]), ep: Int8Array.from([0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11]), eo: Int8Array.from([0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0]) },
  { cp: Int8Array.from([0, 1, 2, 3, 5, 6, 7, 4]), co: new Int8Array(8), ep: Int8Array.from([0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11]), eo: new Int8Array(12) },
  { cp: Int8Array.from([0, 2, 6, 3, 4, 1, 5, 7]), co: Int8Array.from([0, 1, 2, 0, 0, 2, 1, 0]), ep: Int8Array.from([0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11]), eo: new Int8Array(12) },
  { cp: Int8Array.from([0, 1, 3, 7, 4, 5, 2, 6]), co: Int8Array.from([0, 0, 1, 2, 0, 0, 2, 1]), ep: Int8Array.from([0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7]), eo: Int8Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1]) },
];

function mul(a: Cubie, b: Cubie): Cubie {
  const cp = new Int8Array(8), co = new Int8Array(8), ep = new Int8Array(12), eo = new Int8Array(12);
  for (let i = 0; i < 8; i++) { const f = b.cp[i]; cp[i] = a.cp[f]; co[i] = (a.co[f] + b.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { const f = b.ep[i]; ep[i] = a.ep[f]; eo[i] = (a.eo[f] + b.eo[i]) & 1; }
  return { cp, co, ep, eo };
}

function inv(a: Cubie): Cubie {
  const cp = new Int8Array(8), co = new Int8Array(8), ep = new Int8Array(12), eo = new Int8Array(12);
  for (let i = 0; i < 8; i++) { cp[a.cp[i]] = i; co[a.cp[i]] = (3 - a.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { ep[a.ep[i]] = i; eo[a.ep[i]] = a.eo[i]; }
  return { cp, co, ep, eo };
}

const MOVES: Cubie[] = [];
for (let f = 0; f < 6; f++) {
  let c = idCubie();
  for (let p = 0; p < 3; p++) { c = mul(c, BASIC[f]); MOVES.push(c); }
}

function fromFacelets(s: string): Cubie {
  const c = idCubie();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    const c0 = s[CORNER_FACELET[i][ori]], c1 = s[CORNER_FACELET[i][(ori + 1) % 3]], c2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
    c.cp[i] = CORNER_COLOR.findIndex((cc) => cc[0] === c0 && cc[1] === c1 && cc[2] === c2);
    c.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]], b = s[EDGE_FACELET[i][1]];
    let idx = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b), ori = 0;
    if (idx < 0) { idx = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a); ori = 1; }
    c.ep[i] = idx; c.eo[i] = ori;
  }
  return c;
}

function toFacelets(c: Cubie): string {
  const out = new Array<string>(54);
  for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
  for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++) out[CORNER_FACELET[i][(n + c.co[i]) % 3]] = CORNER_COLOR[c.cp[i]][n];
  for (let i = 0; i < 12; i++) for (let n = 0; n < 2; n++) out[EDGE_FACELET[i][(n + c.eo[i]) & 1]] = EDGE_COLOR[c.ep[i]][n];
  return out.join('');
}

const FCOORDS: [number, number, number, number, number, number][] = [];
for (let f = 0; f < 6; f++) {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      let x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0;
      if (f === 0) { ny = 1; y = 1; z = r - 1; x = c - 1; }
      else if (f === 1) { nx = 1; x = 1; y = 1 - r; z = 1 - c; }
      else if (f === 2) { nz = 1; z = 1; y = 1 - r; x = c - 1; }
      else if (f === 3) { ny = -1; y = -1; z = 1 - r; x = c - 1; }
      else if (f === 4) { nx = -1; x = -1; y = 1 - r; z = c - 1; }
      else { nz = -1; z = -1; y = 1 - r; x = 1 - c; }
      FCOORDS.push([x, y, z, nx, ny, nz]);
    }
  }
}

const NORMAL_TO_CHAR = new Map<string, string>([
  ['0,1,0', 'U'], ['1,0,0', 'R'], ['0,0,1', 'F'],
  ['0,-1,0', 'D'], ['-1,0,0', 'L'], ['0,0,-1', 'B'],
]);

function makeTransform(fn: (pt: [number, number, number]) => [number, number, number]): (c: Cubie) => Cubie {
  const srcIdx = new Int8Array(54);
  const colorMap: Record<string, string> = {};
  for (const [k, ch] of NORMAL_TO_CHAR.entries()) {
    const [nx, ny, nz] = k.split(',').map(Number);
    const [rnx, rny, rnz] = fn([nx, ny, nz]);
    colorMap[ch] = NORMAL_TO_CHAR.get(`${rnx},${rny},${rnz}`)!;
  }
  for (let i = 0; i < 54; i++) {
    const [x, y, z, nx, ny, nz] = FCOORDS[i];
    const [rx, ry, rz] = fn([x, y, z]);
    const [rnx, rny, rnz] = fn([nx, ny, nz]);
    srcIdx[FCOORDS.findIndex((q) => q[0] === rx && q[1] === ry && q[2] === rz && q[3] === rnx && q[4] === rny && q[5] === rnz)] = i;
  }
  return (cubie: Cubie): Cubie => {
    const s = toFacelets(cubie);
    let out = '';
    for (let j = 0; j < 54; j++) out += colorMap[s[srcIdx[j]]];
    return fromFacelets(out);
  };
}

const conjUrf = makeTransform(([x, y, z]) => [y, z, x]);
const URF_INV_FACE = [2, 0, 1, 5, 3, 4];

const D4H_ODD_ROT: number[] = [];
const cPermS = Array.from({ length: 16 }, () => new Int8Array(8));
const cSignS = new Int8Array(16);
const ePermS = Array.from({ length: 16 }, () => new Int8Array(12));
const D4H_CONJ: ((c: Cubie) => Cubie)[] = [];

const cCenters = CORNER_FACELET.map((cf) => [0, 1, 2].map((a) => FCOORDS[cf[0]][3 + a] + FCOORDS[cf[1]][3 + a] + FCOORDS[cf[2]][3 + a]) as [number, number, number]);
const eCenters = EDGE_FACELET.map((ef) => [0, 1, 2].map((a) => FCOORDS[ef[0]][3 + a] + FCOORDS[ef[1]][3 + a]) as [number, number, number]);

for (let s = 0; s < 16; s++) {
  const mirX = s < 8 ? 1 : -1;
  const flipUD = ((s >> 2) & 1) === 0 ? 1 : -1;
  const rotY = s & 3;
  D4H_ODD_ROT.push(rotY & 1);
  cSignS[s] = mirX === 1 ? 1 : 2;
  const fn = (pt: [number, number, number]): [number, number, number] => {
    let x1 = pt[0] * mirX, y1 = pt[1] * flipUD, z1 = pt[2] * (flipUD === -1 ? -1 : 1);
    for (let r = 0; r < rotY; r++) { const tx = z1; z1 = -x1; x1 = tx; }
    return [x1, y1, z1];
  };
  D4H_CONJ.push(makeTransform(fn));
  for (let i = 0; i < 8; i++) {
    const img = fn(cCenters[i]);
    cPermS[s][cCenters.findIndex((q) => q[0] === img[0] && q[1] === img[1] && q[2] === img[2])] = i;
  }
  for (let i = 0; i < 12; i++) {
    const img = fn(eCenters[i]);
    ePermS[s][eCenters.findIndex((q) => q[0] === img[0] && q[1] === img[1] && q[2] === img[2])] = i;
  }
}

const invSym = new Uint8Array(16);
const symMul = new Uint8Array(16 * 16);
for (let a = 0; a < 16; a++) {
  for (let b = 0; b < 16; b++) {
    for (let c = 0; c < 16; c++) {
      let ok = true;
      for (let j = 0; j < 8; j++) if (cPermS[b][cPermS[a][j]] !== cPermS[c][j]) ok = false;
      if (ok && ((cSignS[a] * cSignS[b]) % 3 === cSignS[c])) symMul[a * 16 + b] = c;
    }
    if (symMul[a * 16 + b] === 0) invSym[a] = b;
  }
}

const symMove = new Uint8Array(16 * 18);
for (let s = 0; s < 16; s++) {
  for (let m = 0; m < 18; m++) {
    const tf = toFacelets(D4H_CONJ[s](MOVES[m]));
    symMove[s * 18 + m] = MOVES.findIndex((x) => toFacelets(x) === tf);
  }
}

const C_NK: number[][] = Array.from({ length: 13 }, () => new Array<number>(13).fill(0));
for (let n = 0; n <= 12; n++) {
  C_NK[n][0] = 1;
  for (let k = 1; k <= n; k++) C_NK[n][k] = C_NK[n - 1][k - 1] + C_NK[n - 1][k];
}

function getTwist(co: Int8Array, off = 0): number { let r = 0; for (let i = 0; i < 7; i++) r = r * 3 + co[off + i]; return r; }
function setTwist(co: Int8Array, v: number): void { let s = 0; for (let i = 6; i >= 0; i--) { co[i] = v % 3; s += co[i]; v = (v / 3) | 0; } co[7] = (3 - (s % 3)) % 3; }
function getFlip(eo: Int8Array, off = 0): number { let r = 0; for (let i = 0; i < 11; i++) r = (r << 1) | eo[off + i]; return r; }
function setFlip(eo: Int8Array, v: number): void { let p = 0; for (let i = 10; i >= 0; i--) { eo[i] = v & 1; p ^= eo[i]; v >>= 1; } eo[11] = p; }
function getSlice(ep: Int8Array, off = 0): number {
  let idx = 0, k = 4;
  for (let i = 11; i >= 0; i--) { if (ep[off + i] >= 8) k--; else if (k > 0) idx += C_NK[i][k - 1]; }
  return idx;
}
function setSlice(ep: Int8Array, idx: number): void {
  let k = 4, sv = 11, ov = 7;
  for (let i = 11; i >= 0; i--) {
    if (k > 0 && idx >= C_NK[i][k - 1]) { idx -= C_NK[i][k - 1]; ep[i] = ov--; }
    else if (k > 0) { ep[i] = sv--; k--; }
    else ep[i] = ov--;
  }
}
function getPerm8(arr: Int8Array, off = 0): number {
  let idx = 0;
  for (let i = 7; i > 0; i--) {
    let s = 0; const v = arr[off + i];
    for (let j = i - 1; j >= 0; j--) if (arr[off + j] > v) s++;
    idx = (idx + s) * i;
  }
  return idx;
}
function getPerm4(ep: Int8Array, off = 0): number {
  let idx = 0;
  for (let i = 11; i > 8; i--) {
    let s = 0; const v = ep[off + i];
    for (let j = i - 1; j >= 8; j--) if (ep[off + j] > v) s++;
    idx = (idx + s) * (i - 8);
  }
  return idx;
}
function setPerm4(ep: Int8Array, idx: number): void {
  const avail = [8, 9, 10, 11], leh = [0, 0, 0, 0];
  for (let i = 1; i < 4; i++) { leh[i] = idx % (i + 1); idx = (idx / (i + 1)) | 0; }
  for (let i = 3; i >= 0; i--) { const p = avail.length - 1 - leh[i]; ep[8 + i] = avail[p]; avail.splice(p, 1); }
}

const P2_MOVES = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const twistMove = new Uint16Array(2187 * 18);
const twistConj = new Uint16Array(2187 * 16);
const flipMove = new Uint16Array(2048 * 18);
const sliceMove = new Uint16Array(495 * 18);
const cpMove = new Uint16Array(40320 * 18);
const cpMove10 = new Uint16Array(40320 * 10);
const ep8Move = new Uint16Array(40320 * 10);
const spMove = new Uint8Array(24 * 10);

function initMoveTables(): void {
  const c = idCubie(), co2 = new Int8Array(8);
  for (let t = 0; t < 2187; t++) {
    setTwist(c.co, t);
    for (let m = 0; m < 18; m++) twistMove[t * 18 + m] = getTwist(mul(c, MOVES[m]).co);
    for (let s = 0; s < 16; s++) {
      const sgn = cSignS[s], pm = cPermS[s];
      for (let j = 0; j < 8; j++) co2[j] = (c.co[pm[j]] * sgn) % 3;
      twistConj[(t << 4) | s] = getTwist(co2);
    }
  }
  const c2 = idCubie();
  for (let f = 0; f < 2048; f++) { setFlip(c2.eo, f); for (let m = 0; m < 18; m++) flipMove[f * 18 + m] = getFlip(mul(c2, MOVES[m]).eo); }
  const c3 = idCubie();
  for (let sl = 0; sl < 495; sl++) { setSlice(c3.ep, sl); for (let m = 0; m < 18; m++) sliceMove[sl * 18 + m] = getSlice(mul(c3, MOVES[m]).ep); }

  const seenCp = new Uint8Array(40320), qCp = [Int8Array.from([0, 1, 2, 3, 4, 5, 6, 7])], qCpIdx = [0];
  seenCp[0] = 1;
  for (let h = 0; h < qCp.length; h++) {
    const arr = qCp[h], idx = qCpIdx[h];
    for (let m = 0; m < 18; m++) {
      const mv = MOVES[m].cp, nxt = new Int8Array(8);
      for (let i = 0; i < 8; i++) nxt[i] = arr[mv[i]];
      const nIdx = getPerm8(nxt);
      cpMove[idx * 18 + m] = nIdx;
      if (!seenCp[nIdx]) { seenCp[nIdx] = 1; qCp.push(nxt); qCpIdx.push(nIdx); }
    }
    for (let mi = 0; mi < 10; mi++) cpMove10[idx * 10 + mi] = cpMove[idx * 18 + P2_MOVES[mi]];
  }

  const seenEp = new Uint8Array(40320), qEp = [Int8Array.from([0, 1, 2, 3, 4, 5, 6, 7])], qEpIdx = [0];
  seenEp[0] = 1;
  for (let h = 0; h < qEp.length; h++) {
    const arr = qEp[h], idx = qEpIdx[h];
    for (let mi = 0; mi < 10; mi++) {
      const mv = MOVES[P2_MOVES[mi]].ep, nxt = new Int8Array(8);
      for (let i = 0; i < 8; i++) nxt[i] = arr[mv[i]];
      const nIdx = getPerm8(nxt);
      ep8Move[idx * 10 + mi] = nIdx;
      if (!seenEp[nIdx]) { seenEp[nIdx] = 1; qEp.push(nxt); qEpIdx.push(nIdx); }
    }
  }

  const c6 = idCubie();
  for (let i = 0; i < 24; i++) {
    setPerm4(c6.ep, i);
    for (let mi = 0; mi < 10; mi++) spMove[i * 10 + mi] = getPerm4(mul(c6, MOVES[P2_MOVES[mi]]).ep);
  }
}
initMoveTables();

function buildPrune2D(nA: number, nB: number, mA: Uint16Array | Uint8Array, sA: number, mB: Uint16Array | Uint8Array, sB: number, nMoves: number): Uint8Array {
  const tot = nA * nB, dist = new Uint8Array(tot).fill(255), q = new Int32Array(tot);
  dist[0] = 0; q[0] = 0;
  let h = 0, t = 1;
  while (h < t) {
    const cur = q[h++], d = dist[cur] + 1, a = (cur / nB) | 0, b = cur - a * nB;
    for (let m = 0; m < nMoves; m++) {
      const nxt = mA[a * sA + m] * nB + mB[b * sB + m];
      if (dist[nxt] === 255) { dist[nxt] = d; q[t++] = nxt; }
    }
  }
  return dist;
}

const pruneCpSp = buildPrune2D(40320, 24, cpMove10, 10, spMove, 10, 10);
const pruneEp8Sp = buildPrune2D(40320, 24, ep8Move, 10, spMove, 10, 10);
const pruneCp10 = new Uint8Array(40320).fill(255);
{
  const q = new Int32Array(40320); pruneCp10[0] = 0; q[0] = 0;
  let h = 0, t = 1;
  while (h < t) {
    const cur = q[h++], d = pruneCp10[cur] + 1;
    for (let mi = 0; mi < 10; mi++) {
      const nxt = cpMove10[cur * 10 + mi];
      if (pruneCp10[nxt] === 255) { pruneCp10[nxt] = d; q[t++] = nxt; }
    }
  }
}

const N_FS = 2048 * 495;
const fsToClass = new Int32Array(N_FS).fill(-1);
const fsToSym = new Uint8Array(N_FS);
let fsMovePacked!: Uint32Array;
let pruneP1!: Uint8Array;
let minDistCls!: Uint8Array;
let CLS_D1 = -1;
const D1_MOVES_BY_TWIST = new Map<number, number[][]>();

function initSymP1(): void {
  const sliceMaskToIdx = new Int16Array(4096).fill(-1), idxToSliceMask = new Uint16Array(495), ep = new Int8Array(12);
  for (let sl = 0; sl < 495; sl++) {
    setSlice(ep, sl);
    let mask = 0;
    for (let i = 0; i < 12; i++) if (ep[i] >= 8) mask |= (1 << i);
    idxToSliceMask[sl] = mask;
    sliceMaskToIdx[mask] = sl;
  }
  const idxToFlipMask = new Uint16Array(2048);
  for (let f = 0; f < 2048; f++) {
    let mask = 0, p = 0;
    for (let i = 0; i < 11; i++) { const b = (f >> (10 - i)) & 1; if (b) mask |= (1 << i); p ^= b; }
    if (p) mask |= (1 << 11);
    idxToFlipMask[f] = mask;
  }
  const flipMaskToIdx = (mask: number): number => {
    let r = 0;
    for (let i = 0; i < 11; i++) r = (r << 1) | ((mask >> i) & 1);
    return r;
  };
  const classToRep: number[] = [], repSelfSymMask: number[] = [];
  for (let fs = 0; fs < N_FS; fs++) {
    if (fsToClass[fs] !== -1) continue;
    const cls = classToRep.length;
    classToRep.push(fs);
    const f0 = (fs / 495) | 0, sl0 = fs - f0 * 495, fm0 = idxToFlipMask[f0], sm0 = idxToSliceMask[sl0];
    let smask = 0;
    for (let s = 0; s < 16; s++) {
      const pm = ePermS[s], odd = D4H_ODD_ROT[s];
      let sm1 = 0, fm1 = 0;
      for (let j = 0; j < 12; j++) {
        const old = pm[j], isSl = (sm0 >> old) & 1;
        if (isSl) sm1 |= (1 << j);
        const eo = ((fm0 >> old) & 1) ^ (odd ? (isSl ^ (j >= 8 ? 1 : 0)) : 0);
        if (eo) fm1 |= (1 << j);
      }
      const fs1 = flipMaskToIdx(fm1) * 495 + sliceMaskToIdx[sm1];
      if (fs1 === fs && s > 0) smask |= (1 << s);
      if (fsToClass[fs1] === -1) { fsToClass[fs1] = cls; fsToSym[fs1] = invSym[s]; }
    }
    repSelfSymMask.push(smask);
  }
  const nCls = classToRep.length;
  fsMovePacked = new Uint32Array(nCls * 18);
  for (let c = 0; c < nCls; c++) {
    const rep = classToRep[c], f0 = (rep / 495) | 0, sl0 = rep - f0 * 495;
    for (let m = 0; m < 18; m++) {
      const nfs = flipMove[f0 * 18 + m] * 495 + sliceMove[sl0 * 18 + m];
      fsMovePacked[c * 18 + m] = (fsToClass[nfs] << 4) | fsToSym[nfs];
    }
  }
  const repSymArr = Uint16Array.from(repSelfSymMask);
  minDistCls = new Uint8Array(nCls).fill(9);
  minDistCls[0] = 0;
  pruneP1 = new Uint8Array(nCls * 2187).fill(9);
  pruneP1[0] = 0;
  const q = new Uint32Array(900_000);
  q[0] = 0;
  let head = 0, tail = 1, levelEnd = 1;
  const fmp = fsMovePacked, tm = twistMove, tc = twistConj, p1 = pruneP1, mdc = minDistCls;
  for (let d = 0; d <= 7; d++) {
    const nextD = d + 1, storeQ = nextD <= 7;
    while (head < levelEnd) {
      const packed = q[head++], cls = packed >>> 12, t = packed & 4095, baseM = cls * 18, tBase = t * 18;
      for (let m = 0; m < 18; m++) {
        const mp = fmp[baseM + m], nCls = mp >>> 4, dSym = mp & 15;
        const nt = tc[(tm[tBase + m] << 4) | dSym], nIdx = nCls * 2187 + nt;
        if (p1[nIdx] === 9) {
          p1[nIdx] = nextD;
          if (nextD < mdc[nCls]) mdc[nCls] = nextD;
          if (nextD === 1) CLS_D1 = nCls;
          if (storeQ) q[tail++] = (nCls << 12) | nt;
          let sm = repSymArr[nCls];
          while (sm !== 0) {
            const lsb = sm & -sm, s = 31 - Math.clz32(lsb);
            sm ^= lsb;
            const altT = tc[(nt << 4) | s], altIdx = nCls * 2187 + altT;
            if (p1[altIdx] === 9) { p1[altIdx] = nextD; if (storeQ) q[tail++] = (nCls << 12) | altT; }
          }
        }
      }
    }
    levelEnd = tail;
  }
  for (let t = 0; t < 2187; t++) {
    if (pruneP1[CLS_D1 * 2187 + t] !== 1) continue;
    const bySym: number[][] = Array.from({ length: 16 }, () => []);
    for (let sym = 0; sym < 16; sym++) {
      for (let m = 0; m < 18; m++) {
        const f = (m / 3) | 0;
        if (f === 0 || f === 3 || (m % 3) === 1) continue;
        const mSym = symMove[sym * 18 + m];
        const mp = fsMovePacked[CLS_D1 * 18 + mSym];
        if ((mp >>> 4) === 0 && twistConj[(twistMove[t * 18 + mSym] << 4) | (mp & 15)] === 0) {
          bySym[sym].push(m);
        }
      }
    }
    D1_MOVES_BY_TWIST.set(t, bySym);
  }
}
initSymP1();

const NEXT_MOVES: Uint8Array[] = [], NEXT_NON_G1: Uint8Array[] = [], NEXT_P2_IDX: Uint8Array[] = [];
for (let lf = 0; lf <= 6; lf++) {
  const prev = lf === 6 ? -1 : lf, all: number[] = [], nonG1: number[] = [], p2: number[] = [];
  for (let m = 0; m < 18; m++) {
    const f = (m / 3) | 0;
    if (prev >= 0 && (f === prev || f === prev - 3)) continue;
    all.push(m);
    if (f !== 0 && f !== 3 && (m % 3) !== 1) nonG1.push(m);
  }
  for (let mi = 0; mi < 10; mi++) {
    const f = (P2_MOVES[mi] / 3) | 0;
    if (prev >= 0 && (f === prev || f === prev - 3)) continue;
    p2.push(mi);
  }
  NEXT_MOVES.push(Uint8Array.from(all));
  NEXT_NON_G1.push(Uint8Array.from(nonG1));
  NEXT_P2_IDX.push(Uint8Array.from(p2));
}
const PREV_MOVES: Uint8Array[] = [], PREV_NON_G1: Uint8Array[] = [];
for (let nf = 0; nf <= 6; nf++) {
  const nxt = nf === 6 ? -1 : nf, all: number[] = [], nonG1: number[] = [];
  for (let m = 0; m < 18; m++) {
    const fu = (m / 3) | 0;
    if (nxt >= 0 && (nxt === fu || nxt === fu - 3)) continue;
    all.push(m);
    if (fu !== 0 && fu !== 3 && (m % 3) !== 1) nonG1.push(m);
  }
  PREV_MOVES.push(Uint8Array.from(all));
  PREV_NON_G1.push(Uint8Array.from(nonG1));
}

const stCp = new Int8Array(10 * 8), stCo = new Int8Array(10 * 8);
const stEp = new Int8Array(10 * 12), stEo = new Int8Array(10 * 12);
const MOD3 = Uint8Array.from([0, 1, 2, 0, 1, 2]);
const mCpFlat = new Int8Array(18 * 8), mCoFlat = new Int8Array(18 * 8);
const mEpFlat = new Int8Array(18 * 12), mEoFlat = new Int8Array(18 * 12);
for (let m = 0; m < 18; m++) {
  for (let i = 0; i < 8; i++) { mCpFlat[m * 8 + i] = MOVES[m].cp[i]; mCoFlat[m * 8 + i] = MOVES[m].co[i]; }
  for (let i = 0; i < 12; i++) { mEpFlat[m * 12 + i] = MOVES[m].ep[i]; mEoFlat[m * 12 + i] = MOVES[m].eo[i]; }
}

const p1Path = new Int32Array(20), p2Path = new Int32Array(20), bRevPath = new Int32Array(10);
const epBufA = new Int8Array(12), epBufB = new Int8Array(12);
let gBestSol: number[] | null = null;
let gBestLen = 25, gStopAtLen = 0, gNodeBudget = 1e9, gNodesUsed = 0;
let gCurAxis = 0, gCurInv = false, gBLen = 0, gATarget = 0, gK = 0, gFirstBFace = -1, gCp0 = 0, gEOff = 0;

function unmapMoveAxis(m: number, axis: number): number {
  let f = (m / 3) | 0; const p = m % 3;
  for (let a = 0; a < axis; a++) f = URF_INV_FACE[f];
  return f * 3 + p;
}
function invertMoveSeq(seq: number[]): number[] {
  const out = new Array<number>(seq.length);
  for (let i = 0; i < seq.length; i++) { const m = seq[seq.length - 1 - i]; out[i] = ((m / 3) | 0) * 3 + (2 - (m % 3)); }
  return out;
}

function searchP2(cp: number, ep8: number, sp: number, d2: number, rem2: number, lastFaceIdx: number): boolean {
  const h2 = Math.max(pruneCpSp[cp * 24 + sp], pruneEp8Sp[ep8 * 24 + sp]);
  if (h2 > rem2) return false;
  if (rem2 === 0) {
    if (gFirstBFace >= 0) {
      const lf = lastFaceIdx === 6 ? -1 : lastFaceIdx;
      if (lf >= 0 && (gFirstBFace === lf || gFirstBFace === lf - 3)) return false;
    }
    return true;
  }
  const allowed = NEXT_P2_IDX[lastFaceIdx], cpBase = cp * 10, epBase = ep8 * 10, spBase = sp * 10;
  for (let i = 0; i < allowed.length; i++) {
    const mi = allowed[i], m = P2_MOVES[mi];
    p2Path[d2] = m;
    if (searchP2(cpMove10[cpBase + mi], ep8Move[epBase + mi], spMove[spBase + mi], d2 + 1, rem2 - 1, (m / 3) | 0)) return true;
  }
  return false;
}

function checkG1Hit(lastAFace: number, eOff: number): void {
  const maxM = gBestLen - 1 - gK;
  if (maxM < 1) return;
  let cp1 = gCp0;
  for (let i = 0; i < gATarget; i++) cp1 = cpMove[cp1 * 18 + p1Path[i]];
  if (pruneCp10[cp1] > maxM) return;
  let srcArr = stEp, srcOff = eOff;
  for (let i = 0; i < gATarget; i++) {
    const mOff = p1Path[i] * 12;
    const dst = (i & 1) === 0 ? epBufA : epBufB;
    for (let j = 0; j < 12; j++) dst[j] = srcArr[srcOff + mEpFlat[mOff + j]];
    srcArr = dst; srcOff = 0;
  }
  const sp = getPerm4(srcArr, srcOff);
  const hCpSp = pruneCpSp[cp1 * 24 + sp];
  if (hCpSp > maxM) return;
  const ep8 = getPerm8(srcArr, srcOff);
  const minM = Math.max(1, hCpSp, pruneEp8Sp[ep8 * 24 + sp]);
  if (minM > maxM) return;
  for (let mLen = minM; mLen <= gBestLen - 1 - gK; mLen++) {
    if (searchP2(cp1, ep8, sp, 0, mLen, lastAFace)) {
      const raw = new Array<number>(gATarget + mLen + gBLen);
      let pos = 0;
      for (let i = 0; i < gATarget; i++) raw[pos++] = unmapMoveAxis(p1Path[i], gCurAxis);
      for (let i = 0; i < mLen; i++) raw[pos++] = unmapMoveAxis(p2Path[i], gCurAxis);
      for (let i = gBLen - 1; i >= 0; i--) raw[pos++] = unmapMoveAxis(bRevPath[i], gCurAxis);
      gBestSol = gCurInv ? invertMoveSeq(raw) : raw;
      gBestLen = raw.length;
      return;
    }
  }
}

function dfsASym(cls: number, sym: number, tSym: number, g: number, rem1: number, lastFaceIdx: number): void {
  if (gK + 1 >= gBestLen || gBestLen <= gStopAtLen || gNodesUsed >= gNodeBudget) return;
  gNodesUsed++;
  const clsBase = cls * 18, symBase = sym * 18, tBase = tSym * 18;
  if (rem1 === 1) {
    const allowed = NEXT_NON_G1[lastFaceIdx];
    for (let i = 0; i < allowed.length; i++) {
      const m = allowed[i];
      const mSym = symMove[symBase + m];
      const mp = fsMovePacked[clsBase + mSym];
      if ((mp >>> 4) === 0 && twistConj[(twistMove[tBase + mSym] << 4) | (mp & 15)] === 0) {
        p1Path[g] = m;
        checkG1Hit((m / 3) | 0, gEOff);
        if (gK + 1 >= gBestLen || gBestLen <= gStopAtLen) return;
      }
    }
    return;
  }
  if (rem1 === 2) {
    const allowed = NEXT_MOVES[lastFaceIdx];
    const d1Base = CLS_D1 * 2187;
    for (let i = 0; i < allowed.length; i++) {
      const m = allowed[i];
      const mSym = symMove[symBase + m];
      const mp = fsMovePacked[clsBase + mSym];
      if ((mp >>> 4) !== CLS_D1) continue;
      const dSym = mp & 15;
      const nt = twistConj[(twistMove[tBase + mSym] << 4) | dSym];
      if (pruneP1[d1Base + nt] !== 1) continue;
      p1Path[g] = m;
      const lf1 = (m / 3) | 0;
      const nSym = symMul[(dSym << 4) | sym];
      const cands = D1_MOVES_BY_TWIST.get(nt)![nSym];
      for (let c = 0; c < cands.length; c++) {
        const mLast = cands[c];
        const fLast = (mLast / 3) | 0;
        if (fLast === lf1 || fLast === lf1 - 3) continue;
        p1Path[g + 1] = mLast;
        checkG1Hit(fLast, gEOff);
        if (gK + 1 >= gBestLen || gBestLen <= gStopAtLen) return;
      }
    }
    return;
  }
  const allowed = NEXT_MOVES[lastFaceIdx];
  const nextRem = rem1 - 1;
  if (nextRem <= 8) {
    for (let i = 0; i < allowed.length; i++) {
      const m = allowed[i];
      const mSym = symMove[symBase + m];
      const mp = fsMovePacked[clsBase + mSym];
      const nCls = mp >>> 4;
      if (minDistCls[nCls] > nextRem) continue;
      const dSym = mp & 15;
      const ntSym = twistConj[(twistMove[tBase + mSym] << 4) | dSym];
      if (pruneP1[nCls * 2187 + ntSym] > nextRem) continue;
      p1Path[g] = m;
      dfsASym(nCls, symMul[(dSym << 4) | sym], ntSym, g + 1, nextRem, (m / 3) | 0);
      if (gK + 1 >= gBestLen || gBestLen <= gStopAtLen || gNodesUsed >= gNodeBudget) return;
    }
  } else {
    for (let i = 0; i < allowed.length; i++) {
      const m = allowed[i];
      const mSym = symMove[symBase + m];
      const mp = fsMovePacked[clsBase + mSym];
      const nCls = mp >>> 4, dSym = mp & 15;
      const ntSym = twistConj[(twistMove[tBase + mSym] << 4) | dSym];
      p1Path[g] = m;
      dfsASym(nCls, symMul[(dSym << 4) | sym], ntSym, g + 1, nextRem, (m / 3) | 0);
      if (gK + 1 >= gBestLen || gBestLen <= gStopAtLen || gNodesUsed >= gNodeBudget) return;
    }
  }
}

function evalLeafB(bLen: number, aTarget: number): void {
  gNodesUsed++;
  if (gNodesUsed >= gNodeBudget) return;
  const cOff = bLen * 8, eOff = bLen * 12;
  const fs = getFlip(stEo, eOff) * 495 + getSlice(stEp, eOff);
  const cls = fsToClass[fs];
  if (aTarget <= 8 && minDistCls[cls] > aTarget) return;
  const sym = fsToSym[fs];
  const tSym = twistConj[(getTwist(stCo, cOff) << 4) | sym];
  if (aTarget <= 8 && pruneP1[cls * 2187 + tSym] > aTarget) return;
  gCp0 = getPerm8(stCp, cOff);
  gEOff = eOff;
  gFirstBFace = bLen > 0 ? ((bRevPath[bLen - 1] / 3) | 0) : -1;
  if (aTarget === 0) {
    if (cls === 0 && tSym === 0) checkG1Hit(6, eOff);
    return;
  }
  dfsASym(cls, sym, tSym, 0, aTarget, 6);
}

function dfsBBack(idx: number, bLen: number, nextFaceIdx: number, aTarget: number): void {
  if (gK + 1 >= gBestLen || gBestLen <= gStopAtLen || gNodesUsed >= gNodeBudget) return;
  if (idx === bLen) {
    evalLeafB(bLen, aTarget);
    return;
  }
  const allowed = idx === bLen - 1 ? PREV_NON_G1[nextFaceIdx] : PREV_MOVES[nextFaceIdx];
  const pCOff = idx * 8, nCOff = (idx + 1) * 8;
  const pEOff = idx * 12, nEOff = (idx + 1) * 12;
  for (let k = 0; k < allowed.length; k++) {
    const m = allowed[k];
    bRevPath[idx] = m;
    const mc = m * 8, me = m * 12;
    for (let i = 0; i < 8; i++) {
      const xc = stCp[pCOff + i];
      stCp[nCOff + i] = mCpFlat[mc + xc];
      stCo[nCOff + i] = MOD3[mCoFlat[mc + xc] + stCo[pCOff + i]];
    }
    for (let i = 0; i < 12; i++) {
      const xe = stEp[pEOff + i];
      stEp[nEOff + i] = mEpFlat[me + xe];
      stEo[nEOff + i] = mEoFlat[me + xe] ^ stEo[pEOff + i];
    }
    dfsBBack(idx + 1, bLen, (m / 3) | 0, aTarget);
    if (gK + 1 >= gBestLen || gBestLen <= gStopAtLen || gNodesUsed >= gNodeBudget) return;
  }
}

interface CubeState {
  views: { cubie: Cubie; axis: number; inv: boolean }[] | null;
  bestSol: number[] | null;
  bestLen: number;
}

function runViewOnCube(state: CubeState, K: number, b: number, v: number, stopAtLen: number, budget: number): number {
  if (!state.views || K + 1 >= state.bestLen || state.bestLen <= stopAtLen || budget <= 0) return 0;
  const a = K - b;
  if (b === a && (v & 1) === 1) return 0;
  gBestSol = state.bestSol;
  gBestLen = state.bestLen;
  gStopAtLen = stopAtLen;
  gNodeBudget = budget;
  gNodesUsed = 0;
  gBLen = b; gATarget = a; gK = K;
  const vc = state.views[v];
  gCurAxis = vc.axis; gCurInv = vc.inv;
  for (let i = 0; i < 8; i++) { stCp[i] = vc.cubie.cp[i]; stCo[i] = vc.cubie.co[i]; }
  for (let i = 0; i < 12; i++) { stEp[i] = vc.cubie.ep[i]; stEo[i] = vc.cubie.eo[i]; }
  dfsBBack(0, b, 6, a);
  state.bestSol = gBestSol;
  state.bestLen = gBestLen;
  return gNodesUsed;
}

function runPairOnCube(state: CubeState, K: number, b: number, stopAtLen: number, budget: number): number {
  let used = 0;
  for (let v = 0; v < 6; v++) {
    if (!state.views || K + 1 >= state.bestLen || state.bestLen <= stopAtLen || used >= budget) break;
    used += runViewOnCube(state, K, b, v, stopAtLen, budget - used);
  }
  return used;
}

function solveSet(cubies: Cubie[]): number[][] {
  const states: CubeState[] = cubies.map((orig) => {
    if (
      getTwist(orig.co) === 0 && getFlip(orig.eo) === 0 && getSlice(orig.ep) === 0 &&
      getPerm8(orig.cp) === 0 && getPerm8(orig.ep) === 0 && getPerm4(orig.ep) === 0
    ) return { views: null, bestSol: [], bestLen: 0 };
    const views: { cubie: Cubie; axis: number; inv: boolean }[] = [];
    let cF = orig, cI = inv(orig);
    for (let axis = 0; axis < 3; axis++) {
      views.push({ cubie: cF, axis, inv: false });
      views.push({ cubie: cI, axis, inv: true });
      if (axis < 2) { cF = conjUrf(cF); cI = conjUrf(cI); }
    }
    let bestSol: number[] | null = null, bestLen = 25;
    for (let v = 0; v < 6; v += 2) {
      const c = views[v].cubie;
      if (getFlip(c.eo) === 0 && getSlice(c.ep) === 0 && getTwist(c.co) === 0) {
        gFirstBFace = -1;
        const cp = getPerm8(c.cp), ep8 = getPerm8(c.ep), sp = getPerm4(c.ep);
        for (let mLen = 0; mLen < bestLen; mLen++) {
          if (searchP2(cp, ep8, sp, 0, mLen, 6)) {
            const raw: number[] = [];
            for (let i = 0; i < mLen; i++) raw.push(unmapMoveAxis(p2Path[i], views[v].axis));
            bestSol = raw; bestLen = mLen; break;
          }
        }
      }
    }
    return { views, bestSol, bestLen };
  });

  // Wave 1: Complete K = 1..12 (b = 0..min(4, K>>1)) on every cube (~2.2s total across all 10 cubes!)
  for (const st of states) {
    if (!st.views) continue;
    for (let K = 1; K <= 12; K++) {
      if (K + 1 >= st.bestLen || st.bestLen <= 14) break;
      const maxB = Math.min(4, K >> 1);
      for (let b = 0; b <= maxB; b++) {
        if (K + 1 >= st.bestLen || st.bestLen <= 14) break;
        runPairOnCube(st, K, b, 14, 5_000_000);
      }
    }
  }

  // Post-Wave-1 deterministic budget: 11,500,000 work units (~18.5s total wall time, inside 1/3 of 60s budget!)
  let globalBudget = 11_500_000;
  const done13 = Array.from({ length: states.length }, () => new Uint8Array(6));
  const done14 = Array.from({ length: states.length }, () => new Uint8Array(6 * 6));

  // Phase A: Eliminate EVERY bestLen >= 19 cube FIRST using highest-ROI order [3, 2, 0, 1, 4]!
  for (const b of [3, 2, 0, 1, 4]) {
    if (globalBudget <= 0) break;
    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      if (!st.views || st.bestLen < 19 || done13[i][b] || globalBudget <= 0) continue;
      globalBudget -= runPairOnCube(st, 13, b, 18, globalBudget);
      if (st.bestLen >= 19) done13[i][b] = 1;
    }
  }
  // View-interleaved K = 14 across any cube STILL >= 19 so one slow view never starves another cube!
  for (const b of [4, 3, 2, 1]) {
    for (let v = 0; v < 6; v++) {
      if (globalBudget <= 0) break;
      for (let i = 0; i < states.length; i++) {
        const st = states[i];
        if (!st.views || st.bestLen < 19 || done14[i][b * 6 + v] || globalBudget <= 0) continue;
        globalBudget -= runViewOnCube(st, 14, b, v, 18, Math.min(globalBudget, 1_500_000));
        if (st.bestLen >= 19) done14[i][b * 6 + v] = 1;
      }
    }
  }

  // Phase B: Run K = 13 (without ever repeating already-completed (i, b)!) on bestLen === 18 -> 17, then 17 -> 16!
  for (const targetFrom of [18, 17, 16]) {
    for (const b of [3, 2, 1, 0, 4]) {
      if (globalBudget <= 0) break;
      for (let i = 0; i < states.length; i++) {
        const st = states[i];
        if (!st.views || st.bestLen !== targetFrom || done13[i][b] || globalBudget <= 0) continue;
        globalBudget -= runPairOnCube(st, 13, b, targetFrom - 1, Math.min(globalBudget, 1_500_000));
        if (st.bestLen === targetFrom) done13[i][b] = 1;
      }
    }
  }

  // Phase C: Spend remaining deterministic budget view-interleaved on K = 14 upgrading bestLen === 18 -> 17, then 17 -> 16!
  for (const targetFrom of [18, 17]) {
    for (const b of [4, 3, 2, 1, 0]) {
      for (let v = 0; v < 6; v++) {
        if (globalBudget <= 0) break;
        for (let i = 0; i < states.length; i++) {
          const st = states[i];
          if (!st.views || st.bestLen !== targetFrom || done14[i][b * 6 + v] || globalBudget <= 0) continue;
          globalBudget -= runViewOnCube(st, 14, b, v, targetFrom - 1, Math.min(globalBudget, 1_200_000));
          if (st.bestLen === targetFrom) done14[i][b * 6 + v] = 1;
        }
      }
    }
  }

  return states.map((st) => st.bestSol ?? []);
}

function formatMoves(moves: number[]): string {
  if (moves.length === 0) return '\n';
  return moves.map((m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3]).join(' ') + '\n';
}

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const ids = readdirSync(INPUT_DIR).sort();
const cubies = ids.map((id) => fromFacelets(readFileSync(join(INPUT_DIR, id, 'cube.txt'), 'utf8').trim()));
const solutions = solveSet(cubies);
for (let i = 0; i < ids.length; i++) {
  mkdirSync(join(OUTPUT_DIR, ids[i]), { recursive: true });
  writeFileSync(join(OUTPUT_DIR, ids[i], 'solution.txt'), formatMoves(solutions[i]));
}
