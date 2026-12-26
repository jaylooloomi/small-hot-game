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

export class PathSampler {
  constructor(cellSize, gridSize) {
    this.cell = cellSize;
    this.grid = gridSize;
    this.pieces = [];
    this.nodeDist = [];
    this.seamRanges = [];
    this.total = 0;
  }

  build(cells, frontDir, tailDir, wrap) {
    this.pieces.length = 0;
    this.nodeDist.length = 0;
    this.seamRanges.length = 0;
    this.total = 0;

    if (!cells || cells.length === 0) return;

    const cellAt = (c) => gridToWorld(c.x, c.z, this.grid, this.cell);
    const nodes = [];
    const front = { x: cells[0].x + frontDir.x, z: cells[0].z + frontDir.z };
    const frontWrap = wrap && (front.x < 0 || front.x >= this.grid || front.z < 0 || front.z >= this.grid);
    nodes.push({
      pos: frontWrap ? cellAt(cells[0]).add(new THREE.Vector3(frontDir.x, 0, frontDir.z).multiplyScalar(this.cell)) : cellAt(front),
      seamBefore: false,
    });

    for (let i = 0; i < cells.length; i++) {
      const seamBefore = i > 0 && wrap && (Math.abs(cells[i].x - cells[i - 1].x) > 1 || Math.abs(cells[i].z - cells[i - 1].z) > 1);
      nodes.push({ pos: cellAt(cells[i]), seamBefore });
    }

    const last = cells[cells.length - 1];
    let tv = tailDir;
    if (!tv && cells.length > 1) {
      const prev = cells[cells.length - 2];
      tv = { x: last.x - prev.x, z: last.z - prev.z };
    }
    tv = tv || frontDir;
    const tailPos = cellAt(last).add(new THREE.Vector3(tv.x, 0, tv.z).multiplyScalar(this.cell));
    nodes.push({ pos: tailPos, seamBefore: false });

    const runs = [];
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
    let cursorPos = null;

    for (let r = 0; r < runs.length; r++) {
      const run = runs[r];
      const mapped = [];
      for (let i = 0; i < run.length; i++) mapped.push(nodeOffset + i);
      nodeOffset += run.length;

      if (r > 0) {
        const prevNode = nodes[mapped[0] - 1];
        const nextNode = run[0];
        const dx = wrapDelta(nextNode.pos.x, prevNode.pos.x, this.grid) / this.cell;
        const dz = wrapDelta(nextNode.pos.z, prevNode.pos.z, this.grid) / this.cell;
        const dir = new THREE.Vector3(dx, 0, dz).normalize();
        const a = prevNode.pos.clone().addScaledVector(dir, -this.cell * 0.5);
        const b = nextNode.pos.clone().addScaledVector(dir, this.cell * 0.5);
        const gapStart = this.total;
        this.addLine(cursorPos, a, 1, 0.35);
        const gapLen = this.cell * 0.24;
        this.pieces.push({
          type: 'gap',
          a: a.clone(),
          b: b.clone(),
          len: gapLen,
          start: this.total,
          fadeA: 0,
          fadeB: 0,
          turn: 0,
        });
        this.seamRanges.push([gapStart - this.cell * 0.6, this.total + gapLen + this.cell * 0.6]);
        this.total += gapLen;
        cursorPos = b;
        this.addLine(cursorPos, nextNode.pos, 0.35, 1);
        cursorPos = nextNode.pos.clone();
        this.nodeDist[mapped[0]] = this.total;
      } else {
        cursorPos = run[0].pos.clone();
        this.nodeDist[mapped[0]] = 0;
      }

      for (let i = 1; i < run.length; i++) {
        const prev = run[i - 1].pos;
        const cur = run[i].pos;
        const next = run[i + 1] ? run[i + 1].pos : null;
        const dIn = new THREE.Vector3().subVectors(cur, prev).normalize();

        if (next) {
          const dOut = new THREE.Vector3().subVectors(next, cur).normalize();
          if (dIn.dot(dOut) < 0.999) {
            const r = Math.min(this.cell * 0.36, prev.distanceTo(cur) * 0.48, cur.distanceTo(next) * 0.48);
            const entry = cur.clone().addScaledVector(dIn, -r);
            const exit = cur.clone().addScaledVector(dOut, r);
            this.addLine(cursorPos, entry, 1, 1);
            cursorPos = entry.clone();
            const c0 = this.total;
            const len = this.quadLength(entry, cur, exit);
            const turn = dIn.x * dOut.z - dIn.z * dOut.x;
            this.pieces.push({ type: 'quad', a: entry, c: cur.clone(), b: exit, len, start: c0, fadeA: 1, fadeB: 1, turn });
            this.total += len;
            cursorPos = exit.clone();
            this.nodeDist[mapped[i]] = c0 + len * 0.5;
            continue;
          }
        }
        this.addLine(cursorPos, cur, 1, 1);
        cursorPos = cur.clone();
        this.nodeDist[mapped[i]] = this.total;
      }
    }
  }

  addLine(from, to, fadeA, fadeB) {
    if (!from || !to) return;
    const len = from.distanceTo(to);
    if (len < 1e-5) return;
    const dir = new THREE.Vector3().subVectors(to, from).normalize();
    this.pieces.push({ type: 'line', a: from.clone(), b: to.clone(), dir, len, start: this.total, fadeA, fadeB, turn: 0 });
    this.total += len;
  }

  quadLength(a, c, b) {
    const tmp = new THREE.Vector3();
    let len = 0;
    let prev = a;
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      tmp.set(0, 0, 0)
        .addScaledVector(a, u * u)
        .addScaledVector(c, 2 * u * t)
        .addScaledVector(b, t * t);
      len += tmp.distanceTo(prev);
      prev = tmp.clone();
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
    let piece = this.pieces[this.pieces.length - 1];
    for (let i = 0; i < this.pieces.length; i++) {
      if (dist <= this.pieces[i].start + this.pieces[i].len + 1e-5) {
        piece = this.pieces[i];
        break;
      }
    }
    if (!piece) {
      outPos.set(0, 0, 0);
      outTangent.set(0, 0, 1);
      return { fade: 0, turn: 0, gap: true };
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
      const [s, e] = this.seamRanges[i];
      if (dist > s && dist < e) {
        const k = Math.min((dist - s) / (e - s), (e - dist) / (e - s)) * 2;
        fade *= THREE.MathUtils.smoothstep(k, 0, 1);
      }
    }
    return { fade, turn: piece.turn || 0, gap: piece.type === 'gap' };
  }
}
