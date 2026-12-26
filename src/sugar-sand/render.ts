import { SIZE } from './sand';
import * as T from 'three';

function ruler() {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  const metal = ctx.createLinearGradient(0, 0, 0, 160);
  ['#857e76', '#fefdfb', '#cbc5be', '#9b9795', '#eeeae8', '#787070'].forEach((c, i) =>
    metal.addColorStop(i / 5, c),
  );
  ctx.fillStyle = metal;
  ctx.fillRect(0, 0, 1200, 160);
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? '#fff1' : '#00000008';
    ctx.fillRect(Math.random() * 1200, Math.random() * 160, 100, 0.6);
  }
  ctx.fillStyle = '#433d39';
  ctx.font = '28px Arial';
  for (let i = 0; i < 100; i++) {
    const x = 14 + i * 12;
    ctx.fillRect(x, 0, 2, i % 10 === 0 ? 54 : i % 5 === 0 ? 40 : 27);
    if (i % 10 === 0) ctx.fillText(String(i / 10), x - 7, 84);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map }));
}

export function studio(host: HTMLElement, onResize: () => void) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(0, SIZE, SIZE, 0, 0.1, 100);
  camera.position.z = 50;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  host.prepend(renderer.domElement);
  const geo = new T.BufferGeometry();
  const xyz = new Float32Array(SIZE * SIZE * 3);
  const slope = new T.BufferAttribute(new Float32Array(SIZE * SIZE), 1).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('slope', slope);
  const attr = new T.BufferAttribute(xyz, 3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', attr);
  const uniforms = {
    scale: { value: 1 },
    base: { value: new T.Color() },
    seed: { value: 0 },
    accent: { value: new T.Color() },
    fleck: { value: 0.95 },
  };
  new ResizeObserver(() => {
    const s = Math.min(1800, Math.ceil(host.clientWidth * devicePixelRatio));
    renderer.setSize(s, s, false);
    onResize();
    uniforms.scale.value = s / SIZE;
  }).observe(host);
  for (const shadow of [true, false]) {
    const material = new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
 attribute float slope; uniform float scale,seed;
 varying float grain;
 varying float light;
 float rand(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))+seed));}
 void main(){
 vec2 p=position.xy;
 grain=rand(p);
 float h=position.z;
 light=h+slope*3.;
 vec2 jitter=vec2(grain,rand(p.yx))-.5;
 vec2 pos=p+jitter*.84+vec2(0.,h*.24);
 ${shadow ? 'pos+=vec2(.55,-.7)*h;' : ''}
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,0.,1.);
 gl_PointSize=scale*${shadow ? '(3.+h*.68)' : '(1.65+grain*.64)'};
 }`,
      fragmentShader: `
 uniform vec3 base,accent; uniform float fleck;
 varying float grain,light;
 void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float d=dot(p,p);
 if(d>1.)discard;
 ${
   shadow
     ? 'gl_FragColor=vec4(.11,.039,.009,.084*(1.-d));'
     : `
 float shine=max(0.,1.-3.*length(p+vec2(.32)));
 vec3 color=mix(base,accent,smoothstep(fleck,1.,grain))*(.52+grain*.75)*(.72+.42*smoothstep(0.,9.,light))*(1.-.22*(p.y+p.x));
 gl_FragColor=vec4(color+vec3(shine*shine*.76),1.);
 #include <colorspace_fragment>
 `
 }
 }`,
    });
    const points = new T.Points(geo, material);
    points.frustumCulled = false;
    points.renderOrder = shadow ? 0 : 1;
    scene.add(points);
  }
  const tool = ruler(),
    shade = new T.Mesh(
      tool.geometry,
      new T.MeshBasicMaterial({ color: 0x361b11, transparent: true, opacity: 0.17 }),
    );
  tool.material.transparent = true;
  tool.renderOrder = 3;
  shade.renderOrder = 2;
  scene.add(tool, shade);
  return {
    canvas: renderer.domElement,
    flavor(color: string, accent: string, fleck: number) {
      uniforms.accent.value.set(accent);
      uniforms.fleck.value = fleck;
      uniforms.base.value.set(color);
      uniforms.seed.value = Math.random();
    },
    draw(h: Float32Array, x: number, y: number, r: number, angle: number, sweep: boolean, visible: boolean) {
      let n = 0;
      // Temporary mound travels against the leading edge of the blade.
      const c = Math.cos(angle),
        s = Math.sin(angle);
      for (let i = 0; i < h.length; i++) {
        const a = i % SIZE,
          b = (i / SIZE) | 0;
        let z = h[i];
        if (r && Math.abs(a - x) < 55 && Math.abs(b - y) < 55) {
          const u = (a - x) * c + (b - y) * s,
            v = -(a - x) * s + (b - y) * c;
          if (u < 1) z = Math.max(z, r - Math.hypot((u + r) * 0.65, v * 1.2));
        }
        if (z <= 0.12) continue;
        slope.array[n / 3] =
          ((h[i + 1] || 0) + (h[i + SIZE] || 0) - (h[i - 1] || 0) - (h[i - SIZE] || 0)) * 0.5;
        xyz[n++] = a;
        xyz[n++] = SIZE - b;
        xyz[n++] = Math.min(z, 18);
      }
      slope.clearUpdateRanges();
      if (n) slope.addUpdateRange(0, n / 3);
      slope.needsUpdate = true;
      geo.setDrawRange(0, n / 3);
      attr.clearUpdateRanges();
      if (n) attr.addUpdateRange(0, n);
      attr.needsUpdate = true;
      tool.visible = shade.visible = visible;
      tool.scale.set(sweep ? 530 : 248, sweep ? 40 : 33, 1);
      tool.rotation.z = sweep ? 0 : -angle;
      tool.position.set(sweep ? 250 : x + c * 124, SIZE - (sweep ? y - 20 : y + s * 124), 3);
      shade.scale.copy(tool.scale);
      shade.rotation.copy(tool.rotation);
      shade.position.set(tool.position.x + 3, tool.position.y - 5, 2);
      renderer.render(scene, camera);
    },
  };
}
