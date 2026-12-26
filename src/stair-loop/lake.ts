import * as T from "three";
import { smooth } from "./motion";

const palettes = [
  // water, haze, key, sky, bounce
  [0x6abecf, 0xcceff5, 0xffeed4, 0xfffeff, 0xbedeff],
  [0xc79baf, 0xffdac3, 0xffac6b, 0xffe4ee, 0x9898ee],
  [0x234887, 0x203363, 0x94bbff, 0x889ee8, 0x797ab0],
].map((row) => row.map((hex) => new T.Color(hex)));
export function lightCycle(seconds: number) {
  const phase = (seconds / 36) % 3;
  const index = Math.floor(phase);
  return {
    index,
    next: (index + 1) % 3,
    weight: smooth((phase - index - 0.66) / 0.34),
  };
}

// Place a low, distant ring of ice floes around the play area. Only the
// far half is visible, so orbiting never takes the camera through a peak.
export function createLake(
  scene: T.Scene,
  sun: T.DirectionalLight,
  sky: T.HemisphereLight,
  floor: T.MeshStandardMaterial,
  lamps: T.MeshStandardMaterial,
) {
  const haze = scene.background as T.Color;
  const fog = scene.fog as T.Fog;
  const water = new T.Color(0x6abecf);
  const fill = new T.PointLight(0xffa44d, 0, 7, 1.5);
  fill.position.set(1.4, 1.8, 1);
  scene.add(fill);
  const ribbon = new T.DirectionalLight(0x85fff3, 0);
  ribbon.position.set(2, 4, -6);
  scene.add(ribbon);
  const far = new T.Group();
  const rockPaint = new T.MeshStandardMaterial({
    color: 0x94bad4,
    flatShading: true,
    roughness: 1,
  });
  const icePaint = new T.MeshStandardMaterial({
    color: 0xe8fbff,
    flatShading: true,
    roughness: 0.82,
  });
  const peak = new T.ConeGeometry(1, 1, 7);
  const floe = new T.CylinderGeometry(1, 1.06, 1, 7);
  const m = new T.Object3D();
  const rock = new T.InstancedMesh(peak, rockPaint, 19);
  const caps = new T.InstancedMesh(peak, icePaint, 19);
  const islands = new T.InstancedMesh(floe, icePaint, 49);
  for (let i = 0; i < 19; i++) {
    const x = (i - 9) * 3.6;
    const h = 2.5 + 1.2 * Math.cos(i * 1.8) + 0.7 * Math.sin(i * 4);
    m.rotation.y = i * 1.7;
    m.position.set(x, h / 2 - 0.85, -21 + 2 * Math.sin(i));
    m.scale.set(4.6, h, 4.1);
    m.updateMatrix();
    rock.setMatrixAt(i, m.matrix);
    m.position.y += h * 0.29;
    m.scale.multiplyScalar(0.43);
    m.scale.y = h * 0.42;
    m.updateMatrix();
    caps.setMatrixAt(i, m.matrix);
  }
  for (let i = 0; i < 49; i++) {
    const k = 0.32 + 0.22 * (1 + Math.cos(i * 7));
    m.position.set(16 * Math.sin(i * 2.4), -0.85, -6 - ((i * 7) % 15));
    m.scale.set(k * 1.8, k * 0.36, k);
    m.rotation.y = i;
    m.updateMatrix();
    islands.setMatrixAt(i, m.matrix);
  }
  far.add(rock, caps, islands);
  scene.add(far);
  const auroraPaint = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { clock: { value: 0 }, strength: { value: 0 } },
    vertexShader: `
 varying vec2 vUv;
 void main(){
   vUv=uv;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
    fragmentShader: `
 varying vec2 vUv;
 uniform float clock,strength;
 void main(){
   float x=vUv.x*14.;
   float y=vUv.y-.185-.057*sin(x*1.4+clock)-.06*sin(x*2.2-clock*.7);
   float edge=smoothstep(-.012,.03,y)*exp(-max(y,0.)*9.);
   float rays=.81+.11*sin(80.*x+clock)+.08*cos(173.*x-2.*clock);
   vec3 color=mix(vec3(.08,.91,.69),vec3(.45,.2,.93),smoothstep(0.,.25,y));
   float fade=smoothstep(0.,.12,vUv.x)*smoothstep(0.,.12,1.-vUv.x);
   gl_FragColor=vec4(color,edge*rays*fade*strength);
 }`,
  });
  const aurora = new T.Mesh(new T.PlaneGeometry(52, 19), auroraPaint);
  aurora.position.set(0, 9, -29);
  far.add(aurora);

  // One transparent batch for the soft snowflakes.
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 32;
  const ctx = sprite.getContext("2d")!;
  const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, "white");
  gradient.addColorStop(0.46, "#ffffffed");
  gradient.addColorStop(1, "#ffffff00");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 32, 32);
  const snowPaint = new T.PointsMaterial({
    map: new T.CanvasTexture(sprite),
    size: 0.13,
    transparent: true,
    depthWrite: false,
  });
  const flakes = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(270 * 3), 3);
  flakes.setAttribute("position", points);
  const snow = new T.Points(flakes, snowPaint);
  snow.frustumCulled = false;
  scene.add(snow);
  let time = 0,
    mode = -1;
  const preset = new URLSearchParams(location.search).get("sky");
  if (preset) mode = ["day", "sunset", "night"].indexOf(preset);
  const button = document.getElementById("weather")!;
  function label() {
    button.querySelector("span")!.textContent = [
      "自動日夜",
      "晴日",
      "夕照",
      "雪夜",
    ][mode + 1];
  }
  button.onclick = () => {
    mode = ((mode + 2) % 4) - 1;
    label();
  };
  label();
  const goal = new T.Color();
  let night = 0;
  return (dt: number, camera: T.Camera, playing: boolean) => {
    time += dt;
    const cycle = lightCycle(time);
    const { index, next, weight } =
      mode < 0 ? cycle : { index: mode, next: mode, weight: 0 };
    const mix = dt === 0 ? 1 : 1 - Math.exp(-dt * 4);
    night +=
      ((index === 2 ? 1 - weight : 0) + (next === 2 ? weight : 0) - night) *
      mix;
    function tint(color: T.Color, column: number) {
      goal.copy(palettes[index][column]).lerp(palettes[next][column], weight);
      color.lerp(goal, mix);
    }
    tint(water, 0);
    tint(haze, 1);
    tint(sun.color, 2);
    tint(sky.color, 3);
    tint(sky.groundColor, 4);
    floor.color.copy(water);
    fog.color.copy(haze);
    const distance = camera.position.length();
    fog.near = distance + 3;
    fog.far = distance + 26;
    far.rotation.y = Math.atan2(camera.position.x, camera.position.z);
    aurora.visible = night > 0.01;
    auroraPaint.uniforms.clock.value = time * 0.19;
    auroraPaint.uniforms.strength.value = night * 0.68;
    lamps.emissive.setHex(0xffb642);
    lamps.emissiveIntensity = 0.06 + night * 2;
    fill.intensity = night * 6;
    ribbon.intensity = night * 1.22;
    snowPaint.opacity = (0.07 + 0.78 * night) * (playing ? 0.3 : 1);
    for (let i = 0; i < points.count; i++) {
      const speed = 0.52 + (0.48 * (i % 11)) / 10;
      points.setXYZ(
        i,
        9 * Math.sin(i * 23.91) + Math.sin(i + time * 0.55) * 0.62,
        8 - ((i * 7.423 + time * speed) % 9),
        7 * Math.sin(i * 2.194) - 3,
      );
    }
    points.needsUpdate = true;
  };
}
