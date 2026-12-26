import * as T from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MeshBVH } from 'three-mesh-bvh';
import script from 'occt-import-js/dist/occt-import-js.js?url';
import wasm from 'occt-import-js/dist/occt-import-js.wasm?url';

type Part = {
  attributes: { position: { array: number[] } };
  index: { array: number[] };
};
type Reader = Record<
  string,
  (bytes: Uint8Array, params: null) => { success: boolean; meshes: Part[] }
>;
async function init() {
  const el = document.createElement('script');
  el.src = script;
  await new Promise((ok, fail) => {
    el.onload = ok;
    el.onerror = fail;
    document.head.append(el);
  });
  return (
    window as unknown as { occtimportjs: (options: object) => Promise<Reader> }
  ).occtimportjs({ locateFile: () => wasm });
}
let reader: Promise<Reader> | undefined;
export async function parse(file: File) {
  if (file.size > 25000000) throw Error('檔案超過 25 MB');
  const data = await file.arrayBuffer();
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'stl') return new STLLoader().parse(data);
  const parts: T.BufferGeometry[] = [];
  if (ext === 'obj') {
    new OBJLoader().parse(new TextDecoder().decode(data)).traverse((o) => {
      if (o instanceof T.Mesh) parts.push(o.geometry);
    });
  } else {
    const method = (
      {
        step: 'ReadStepFile',
        stp: 'ReadStepFile',
        igs: 'ReadIgesFile',
        iges: 'ReadIgesFile',
        brep: 'ReadBrepFile',
      } as Record<string, string>
    )[ext || ''];
    if (!method) throw Error();
    const api = await (reader ??= init().catch((e) => {
      reader = undefined;
      throw e;
    }));
    const result = api[method](new Uint8Array(data), null);
    if (!result.success) throw Error();
    for (const m of result.meshes)
      parts.push(
        new T.BufferGeometry()
          .setAttribute(
            'position',
            new T.Float32BufferAttribute(m.attributes.position.array, 3),
          )
          .setIndex(m.index.array),
      );
  }
  const count = parts.reduce(
    (n, g) => n + (g.index?.count ?? g.attributes.position.count),
    0,
  );
  if (!count || count > 3000000) throw Error();
  const vertices = new Float32Array(count * 3);
  let offset = 0;
  for (const g of parts) {
    const a = (g.index ? g.toNonIndexed() : g).attributes.position.array;
    vertices.set(a, offset);
    offset += a.length;
  }
  return new T.BufferGeometry().setAttribute(
    'position',
    new T.BufferAttribute(vertices, 3),
  );
}

// Sample solid spans and thin surfaces along all three axes.
export function sample(g: T.BufferGeometry) {
  const p = g.attributes.position;
  if (!p?.count || p.count > 3000000 || !p.array.every(Number.isFinite))
    throw Error();
  g.center();
  const s = g.boundingBox!.getSize(new T.Vector3());
  const scale = 2.2 / Math.max(s.x, s.y, s.z);
  if (!Number.isFinite(scale)) throw Error();
  g.scale(scale, scale, scale);
  g.computeVertexNormals();
  const tree = new MeshBVH(g);
  const cells = new Map<string, T.Vector3>();
  const step = 0.25;
  for (let axis = 0; axis < 3; axis++) {
    const dir = new T.Vector3().setComponent(axis, 1);
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++) {
        const start = new T.Vector3()
          .setComponent(axis, -2)
          .setComponent((axis + 1) % 3, i * step + 0.0001)
          .setComponent((axis + 2) % 3, j * step + 0.0002);
        const hits = tree
          .raycast(new T.Ray(start, dir), T.DoubleSide)
          .sort((a, b) => a.distance - b.distance);
        for (let k = 0; k < hits.length; k += 2) {
          const lo = Math.round((hits[k].distance - 2) / step),
            hi = hits[k + 1]
              ? Math.round((hits[k + 1].distance - 2) / step)
              : lo;
          for (let n = lo; n <= hi; n++) {
            const v = start
              .clone()
              .multiplyScalar(1 / step)
              .round()
              .setComponent(axis, n);
            cells.set(v.toArray().join(), v.multiplyScalar(step));
          }
        }
      }
  }
  if (!cells.size) throw Error();
  return { points: [...cells.values()], height: Math.max(0.01, s.y * scale) };
}
