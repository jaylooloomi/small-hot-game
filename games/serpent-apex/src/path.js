import * as THREE from 'three';

export function gridToWorld(x, z, grid, cell) {
  const half = (grid - 1) * 0.5;
  return new THREE.Vector3((x - half) * cell, 0, (z - half) * cell);
}

function wrapDelta(a, b, grid) {
  let d = a - b;
  while (d > grid * 0.5) d -= grid;
  while (d < -grid * 0.5) d += grid;
  return d;
}

function makePiece() {
  return {
    type: 'line',
    a: new THREE.Vector3(),
    b: new THREE.Vector3(),
    c: new THREE.Vector3(),
    dir: new THREE.Vector3(),
    len: 0,
    start: 0,
    fadeA: 1,
    fadeB: 1,
    turn: 0,
  };
}

export class PathSampler {
  constructor(cellSize, gridSize) {
    this.cell = cellSize;
    this.grid = gridSize;
    this.pieces = [];
    this.pieceCount = 0;
    this.nodeDist = [];
    this.seamRanges = [];
    this.total = 0;

    this._posPool = [];
    this._nodes = [];
    this._runs = [];
    this._mapped = [];
    this._cursor = new THREE.Vector3();
    this._dIn = new THREE.Vector3();
    this._dOut = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._vA = new THREE.Vector3();
    this._vB = new THREE.Vector3();
    this._tmp = new THREE.Vector3();
    this._prev = new THREE.Vector3();
    this._result = { fade: 1, turn: 0, gap: false };
  }

  posAt(index, gx, gz) {
    let v = this._posPool[index];
    if (!v) {
      v = new THREE.Vector3();
      this._posPool[index] = v;
    }
    const half = (this.grid - 1) * 0.5;
    return v.set((gx - half) * this.cell, 0, (gz - half) * this.cell);
  }

  acquirePiece() {
    let p = this.pieces[this.pieceCount];
    if (!p) {
      p = makePiece();
      this.pieces.push(p);
    }
    this.pieceCount++;
    return p;
  }

  build(cells, frontDir, tailDir, wrap) {
    this.pieceCount = 0;
    this.nodeDist.length = 0;
    this.seamRanges.length = 0;
    this.total = 0;

    if (!cells || cells.length === 0) return;

    const nodes = this._nodes;
    nodes.length = 0;
    const front = { x: cells[0].x + frontDir.x, z: cells[0].z + frontDir.z };
    const frontWrap = wrap && (front.x < 0 || front.x >= this.grid || front.z < 0 || front.z >= this.grid);
    const p0 = frontWrap
      ? this.posAt(0, cells[0].x, cells[0].z).addScaledVector(this._dir.set(frontDir.x, 0, frontDir.z), this.cell)
      : this.posAt(0, front.x, front.z);
    nodes.push({ pos: p0, seamBefore: false });

    for (let i = 0; i < cells.length; i++) {
      const seamBefore = i > 0 && wrap && (Math.abs(cells[i].x - cells[i - 1].x) > 1 || Math.abs(cells[i].z - cells[i - 1].z) > 1);
      nodes.push({ pos: this.posAt(i + 1, cells[i].x, cells[i].z), seamBefore });
    }

    const last = cells[cells.length - 1];
    let tv = tailDir;
    if (!tv && cells.length > 1) {
      const prev = cells[cells.length - 2];
      tv = {
        x: Math.sign(wrapDelta(last.x, prev.x, this.grid)),
        z: Math.sign(wrapDelta(last.z, prev.z, this.grid)),
      };
    }
    tv = tv || frontDir;
    const tailPos = this.posAt(cells.length + 1, last.x, last.z).addScaledVector(this._dir.set(tv.x, 0, tv.z), this.cell);
    nodes.push({ pos: tailPos, seamBefore: false });

    const runs = this._runs;
    runs.length = 0;
    let current = [nodes[0]];
    for (let i = 1; i < nodes.length; i++) {
      if (nodes[i].seamBefore) {
        runs.push(current);
        current = [nodes[i]];
      } else {
        current.push(nodes[i]);
      }
    }
    runs.push(current);

    let nodeOffset = 0;
    for (let r = 0; r < runs.length; r++) {
      const run = runs[r];
      const mapped = this._mapped;
      mapped.length = run.length;
      for (let i = 0; i < run.length; i++) mapped[i] = nodeOffset + i;
      nodeOffset += run.length;

      if (r > 0) {
        const prevNode = nodes[mapped[0] - 1];
        const nextNode = run[0];
        const dx = wrapDelta(nextNode.pos.x, prevNode.pos.x, this.grid) / this.cell;
        const dz = wrapDelta(nextNode.pos.z, prevNode.pos.z, this.grid) / this.cell;
        const dir = this._dir.set(dx, 0, dz).normalize();
        const a = this._vA.copy(prevNode.pos).addScaledVector(dir, -this.cell * 0.5);
        const b = this._vB.copy(nextNode.pos).addScaledVector(dir, this.cell * 0.5);
        const gapStart = this.total;
        this.addLine(this._cursor, a, 1, 0.35);
        const gapLen = this.cell * 0.24;
        const gap = this.acquirePiece();
        gap.type = 'gap';
        gap.a.copy(a);
        gap.b.copy(b);
        gap.len = gapLen;
        gap.start = this.total;
        gap.fadeA = 0;
        gap.fadeB = 0;
        gap.turn = 0;
        this.seamRanges.push([gapStart - this.cell * 0.6, this.total + gapLen + this.cell * 0.6]);
        this.total += gapLen;
        this.addLine(b, nextNode.pos, 0.35, 1);
        this._cursor.copy(nextNode.pos);
        this.nodeDist[mapped[0]] = this.total;
      } else {
        this._cursor.copy(run[0].pos);
        this.nodeDist[mapped[0]] = 0;
      }

      for (let i = 1; i < run.length; i++) {
        const prev = run[i - 1].pos;
        const cur = run[i].pos;
        const next = run[i + 1] ? run[i + 1].pos : null;
        const dIn = this._dIn.subVectors(cur, prev).normalize();

        if (next) {
          const dOut = this._dOut.subVectors(next, cur).normalize();
          if (dIn.dot(dOut) < 0.999) {
            const r = Math.min(this.cell * 0.36, prev.distanceTo(cur) * 0.48, cur.distanceTo(next) * 0.48);
            const entry = this._vA.copy(cur).addScaledVector(dIn, -r);
            const exit = this._vB.copy(cur).addScaledVector(dOut, r);
            this.addLine(this._cursor, entry, 1, 1);
            this._cursor.copy(entry);
            const c0 = this.total;
            const len = this.quadLength(entry, cur, exit);
            const quad = this.acquirePiece();
            quad.type = 'quad';
            quad.a.copy(entry);
            quad.c.copy(cur);
            quad.b.copy(exit);
            quad.len = len;
            quad.start = c0;
            quad.fadeA = 1;
            quad.fadeB = 1;
            quad.turn = dIn.x * dOut.z - dIn.z * dOut.x;
            this.total += len;
            this._cursor.copy(exit);
            this.nodeDist[mapped[i]] = c0 + len * 0.5;
            continue;
          }
        }
        this.addLine(this._cursor, cur, 1, 1);
        this._cursor.copy(cur);
        this.nodeDist[mapped[i]] = this.total;
      }
    }
  }

  addLine(from, to, fadeA, fadeB) {
    if (!from || !to) return;
    const len = from.distanceTo(to);
    if (len < 1e-5) return;
    const piece = this.acquirePiece();
    piece.type = 'line';
    piece.a.copy(from);
    piece.b.copy(to);
    piece.dir.subVectors(to, from).normalize();
    piece.len = len;
    piece.start = this.total;
    piece.fadeA = fadeA;
    piece.fadeB = fadeB;
    piece.turn = 0;
    this.total += len;
  }

  quadLength(a, c, b) {
    const tmp = this._tmp;
    let len = 0;
    this._prev.copy(a);
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      tmp.set(0, 0, 0)
        .addScaledVector(a, u * u)
        .addScaledVector(c, 2 * u * t)
        .addScaledVector(b, t * t);
      len += tmp.distanceTo(this._prev);
      this._prev.copy(tmp);
    }
    return len;
  }

  segmentDistance(i, progress) {
    const a = this.nodeDist[i + 1];
    const b = this.nodeDist[i + 2];
    if (a === undefined) return this.total;
    if (b === undefined) return a;
    return a + (b - a) * (1 - progress);
  }

  sample(d, outPos, outTangent) {
    const dist = THREE.MathUtils.clamp(d, 0, this.total);
    let piece = this.pieces[this.pieceCount - 1];
    for (let i = 0; i < this.pieceCount; i++) {
      if (dist <= this.pieces[i].start + this.pieces[i].len + 1e-5) {
        piece = this.pieces[i];
        break;
      }
    }
    if (!piece) {
      outPos.set(0, 0, 0);
      outTangent.set(0, 0, 1);
      this._result.fade = 0;
      this._result.turn = 0;
      this._result.gap = true;
      return this._result;
    }
    const t = piece.len > 1e-5 ? THREE.MathUtils.clamp((dist - piece.start) / piece.len, 0, 1) : 0;
    if (piece.type === 'line') {
      outPos.lerpVectors(piece.a, piece.b, t);
      outTangent.copy(piece.dir);
    } else if (piece.type === 'quad') {
      const u = 1 - t;
      outPos.set(0, 0, 0)
        .addScaledVector(piece.a, u * u)
        .addScaledVector(piece.c, 2 * u * t)
        .addScaledVector(piece.b, t * t);
      outTangent.set(0, 0, 0)
        .addScaledVector(piece.a, -2 * u)
        .addScaledVector(piece.c, 2 * (1 - 2 * t))
        .addScaledVector(piece.b, 2 * t)
        .normalize();
    } else {
      outPos.copy(piece.a).lerp(piece.b, t * 0.15);
      outTangent.copy(piece.b).sub(piece.a).normalize();
    }

    let fade = piece.fadeA + (piece.fadeB - piece.fadeA) * t;
    for (let i = 0; i < this.seamRanges.length; i++) {
      const range = this.seamRanges[i];
      const s = range[0];
      const e = range[1];
      if (dist > s && dist < e) {
        const k = Math.min((dist - s) / (e - s), (e - dist) / (e - s)) * 2;
        fade *= THREE.MathUtils.smoothstep(k, 0, 1);
      }
    }
    this._result.fade = fade;
    this._result.turn = piece.turn || 0;
    this._result.gap = piece.type === 'gap';
    return this._result;
  }
}
