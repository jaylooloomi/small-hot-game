import * as THREE from 'three';
import { createCeramicBumpTexture } from './proceduralMaps';

/**
 * Creates a realistic glazed mustard-yellow stoneware coffee mug matching 01-opening.png:
 * thick rounded ceramic rim, ergonomic D-handle, clearcoat ceramic sheen, and dark brewed coffee.
 */
export function createRealisticYellowMug(): THREE.Group {
  const mug = new THREE.Group();
  mug.name = 'YellowCeramicMug';

  const bumpMap = createCeramicBumpTexture();
  const ceramicMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d89c1d'),
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.88,
    clearcoatRoughness: 0.14,
    bumpMap,
    bumpScale: 0.0018,
    envMapIntensity: 1.15,
  });

  // Smooth thick-walled stoneware profile (height ~0.105m, outer radius ~0.044m)
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.041, 0.004),
    new THREE.Vector2(0.0435, 0.015),
    new THREE.Vector2(0.0445, 0.095),
    new THREE.Vector2(0.044, 0.103),
    new THREE.Vector2(0.0415, 0.106),
    new THREE.Vector2(0.0385, 0.103),
    new THREE.Vector2(0.038, 0.014),
    new THREE.Vector2(0.0, 0.012),
  ];
  const bodyGeom = new THREE.LatheGeometry(pts, 48);
  const body = new THREE.Mesh(bodyGeom, ceramicMat);
  body.castShadow = true;
  body.receiveShadow = true;
  mug.add(body);

  // Smooth swept ceramic handle (facing left toward cat just like 01-opening.png!)
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.041, 0.086, 0),
    new THREE.Vector3(-0.068, 0.088, 0),
    new THREE.Vector3(-0.075, 0.056, 0),
    new THREE.Vector3(-0.066, 0.024, 0),
    new THREE.Vector3(-0.04, 0.024, 0),
  ]);
  const handleGeom = new THREE.TubeGeometry(handleCurve, 28, 0.0072, 16, false);
  handleGeom.scale(1, 1, 1.35);
  const handle = new THREE.Mesh(handleGeom, ceramicMat);
  handle.castShadow = true;
  handle.receiveShadow = true;
  mug.add(handle);

  // Glossy dark brewed black coffee inside
  const coffeeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#24120a'),
    roughness: 0.06,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.4,
  });
  const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.004, 36), coffeeMat);
  coffee.position.y = 0.088;
  mug.add(coffee);

  return mug;
}
