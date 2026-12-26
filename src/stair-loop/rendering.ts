import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The fixed toy parts have no maps. Bake each transform and vertex colour
// once. Keep animated lamp emission and two-sided track faces independent.
export function batchStage(stage: T.Group, lamps: T.MeshStandardMaterial) {
  const batches = new Map<T.MeshStandardMaterial, T.BufferGeometry[]>();
  const enamel = new T.MeshStandardMaterial({
    roughness: 0.34,
    vertexColors: true,
  });
  const deck = enamel.clone();
  deck.side = T.DoubleSide;
  for (const child of [...stage.children]) {
    if (
      !(child instanceof T.Mesh) ||
      !(child.material instanceof T.MeshStandardMaterial)
    )
      continue;
    const paint =
      child.material === lamps
        ? lamps
        : child.material.side === T.DoubleSide
          ? deck
          : enamel;
    const source: T.BufferGeometry = child.geometry;
    const geometry = source.clone();
    // Retain the vertex cache of indexed rails, spheres and trees.
    if (!geometry.index)
      geometry.setIndex(
        Array.from(
          { length: geometry.getAttribute("position").count },
          (_, i) => i,
        ),
      );
    child.updateMatrix();
    geometry.applyMatrix4(child.matrix);
    geometry.deleteAttribute("uv");
    if (paint !== lamps) {
      const rgb = new Float32Array(geometry.getAttribute("position").count * 3);
      for (let i = 0; i < rgb.length; i += 3)
        child.material.color.toArray(rgb, i);
      geometry.setAttribute("color", new T.BufferAttribute(rgb, 3));
    }
    if (!batches.has(paint)) batches.set(paint, []);
    batches.get(paint)!.push(geometry);
    stage.remove(child);
  }
  for (const [paint, parts] of batches) {
    const surface = new T.Mesh(mergeGeometries(parts), paint);
    surface.castShadow = surface.receiveShadow = true;
    stage.add(surface);
  }
}

// Approximate the diameter of the largest sphere in drawing-buffer pixels.
// At wide angles a 12-sided silhouette deviates by less than one pixel.
export function useDetailedGeometry(pixels: number, wasDetailed: boolean) {
  return pixels > (wasDetailed ? 38 : 48);
}
