import { flavors } from './flavors';
import { Resolution } from './quality';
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

type BladePose = {
  x: number;
  y: number;
  radius: number;
  angle: number;
  lean: number;
  travel: number;
  visible: boolean;
  lift?: number;
  sweep?: boolean;
};

export function studio(host: HTMLElement, onResize: () => void) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(0, SIZE, SIZE, 0, 0.1, 100);
  camera.position.z = 50;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: false, depth: false });
  host.prepend(renderer.domElement);
  const geo = new T.BufferGeometry();
  const surface = new Float32Array(SIZE * SIZE);
  const xyz = new Float32Array(SIZE * SIZE * 3);
  const slope = new T.BufferAttribute(new Float32Array(SIZE * SIZE * 2), 2).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('slope', slope);
  const attr = new T.BufferAttribute(xyz, 3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', attr);
  const tint = new T.BufferAttribute(new Uint8Array(SIZE * SIZE), 1).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('tint', tint);
  const uniforms = {
    colors: { value: flavors.map((f) => new T.Color(f[1])) },
    accents: { value: flavors.map((f) => new T.Color(f[2])) },
    specks: { value: flavors.map((f) => f[3]) },
    scale: { value: 1 },
    base: { value: new T.Color() },
    seed: { value: 0 },
    accent: { value: new T.Color() },
    fleck: { value: 0.95 },
  };
  const resolution = new Resolution();
  function resize() {
    const s = resolution.size;
    renderer.setSize(s, s, false);
    uniforms.scale.value = s / SIZE;
    onResize();
  }
  new ResizeObserver(() => {
    resolution.reset(host.clientWidth, devicePixelRatio);
    resize();
  }).observe(host);
  renderer.domElement.addEventListener('webglcontextrestored', onResize);
  // A soft shadow covers several neighboring grains. Use one in every
  // four grid cells and keep the entire surface for the crystal pass.
  const shadowGeo = new T.BufferGeometry();
  const centers = new T.BufferAttribute(new Float32Array(Math.ceil(SIZE / 4) * SIZE * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  shadowGeo.setAttribute('position', centers);
  for (const shadow of [true, false]) {
    const material = new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      vertexShader: `
 attribute float tint;
 uniform vec3 colors[${flavors.length}],accents[${flavors.length}];
 uniform float specks[${flavors.length}];
 uniform vec3 base,accent; uniform float fleck;
 varying vec3 crystal;
 attribute vec2 slope; uniform float scale,seed;
 varying float grain;
 varying float light;
 float rand(vec2 p){
 vec3 q=fract(p.xyx * vec3(.1031,.1030,.0973)+seed);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
 }
 void main(){
 vec2 p=position.xy;
 grain=rand(p);
 if(tint>0.5){
    int i=int(tint)-1;
    crystal=mix(colors[i],accents[i],smoothstep(specks[i],1.,grain));
 }else crystal=mix(base,accent,smoothstep(fleck,1.,grain));
 float h=position.z;
 vec3 normal=normalize(vec3(-slope,1.));
 float diffuse=max(0.,dot(normal,normalize(vec3(-.55,-.7,1.))));
 light=(.47+.86*diffuse)*(.83+.17*smoothstep(.1,4.,h));
 vec2 jitter=vec2(grain,rand(p.yx))-.5;
 vec2 pos=p+jitter*.84+vec2(0.,h*.24);
 ${shadow ? 'pos+=vec2(.5,-.55)*h;' : ''}
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,0.,1.);
 gl_PointSize=scale*${shadow ? '(3.2+min(h,20.)*.5)' : '(1.65+grain*.64)'};
 }`,
      fragmentShader: `
 varying vec3 crystal;
 varying float grain,light;
 void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float d=dot(p,p);
 if(d>1.)discard;
 ${
   shadow
     ? 'gl_FragColor=vec4(.11,.039,.009,.208*(1.-d));'
     : `
 float crown=sqrt(max(0.,1.-d));
 vec3 facet=normalize(vec3(p,crown));
 float glint=pow(max(0.,dot(facet,normalize(vec3(-.36,-.4,1.)))),18.);
 float rim=.85+.15*crown;
 float shine=glint*(.05+grain*grain*.42)*light;
 vec3 color=crystal*(.60+grain*.70)*light*rim*(1.-.23*(p.y+p.x));
 gl_FragColor=vec4(color+vec3(shine),1.);
 #include <colorspace_fragment>
 `
 }
 }`,
    });
    const points = new T.Points(shadow ? shadowGeo : geo, material);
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
    sample(seconds: number) {
      if (resolution.sample(seconds)) resize();
    },
    idle() {
      resolution.skip();
    },
    flavor(color: string, accent: string, fleck: number) {
      uniforms.accent.value.set(accent);
      uniforms.fleck.value = fleck;
      uniforms.base.value.set(color);
      uniforms.seed.value = Math.random();
    },
    draw(h: Float32Array, pose?: BladePose, paint?: { tints: Uint8Array; tint: number }) {
      const {
        x,
        y,
        radius: r,
        angle,
        lean,
        travel,
        visible,
        sweep = false,
        lift = 0,
      } = pose ?? { x: 0, y: 0, radius: 0, angle: 0, lean: 0, travel: 0, visible: false };
      let n = 0,
        ns = 0;
      const c = Math.cos(angle),
        s = Math.sin(angle);
      // Include the blade load in the same surface as the stationary ridges
      // so its normals, contact shadow and highlights agree at intersections.
      const field = r > 0 ? surface : h;
      if (r > 0) {
        surface.set(h);
        const span = Math.ceil(2.8 * r);
        for (let b = Math.max(0, Math.floor(y) - span); b <= Math.min(SIZE - 1, Math.ceil(y) + span); b++) {
          for (let a = Math.max(0, Math.floor(x) - span); a <= Math.min(SIZE - 1, Math.ceil(x) + span); a++) {
            const u = (a - x) * c + (b - y) * s;
            if (u > 1) continue;
            const v = -(a - x) * s + (b - y) * c - lean * u * 0.27;
            const ridge = 1.03 * r - Math.hypot((u + r * 0.69) * 0.61, v * 1.1);
            if (ridge <= 0) continue;
            const k = b * SIZE + a;
            const ripple = 0.36 * Math.sin(0.7 * u + 0.3 * v + travel * 0.23);
            surface[k] = Math.max(h[k], ridge + ripple);
          }
        }
      }
      for (let i = 0; i < field.length; i++) {
        const z = field[i];
        if (z <= 0.12) continue;
        const a = i % SIZE,
          b = (i / SIZE) | 0;
        const q = (n / 3) * 2;
        slope.array[q] = ((a < SIZE - 1 ? field[i + 1] : z) - (a ? field[i - 1] : z)) * 0.5;
        slope.array[q + 1] = ((field[i + SIZE] ?? z) - (field[i - SIZE] ?? z)) * 0.5;
        if (((a + 2 * b) & 3) === 0) {
          centers.array[ns++] = a;
          centers.array[ns++] = SIZE - b;
          centers.array[ns++] = Math.min(z, 30);
        }
        tint.array[n / 3] = paint ? (z > h[i] ? paint.tint : paint.tints[i]) : 0;
        xyz[n++] = a;
        xyz[n++] = SIZE - b;
        xyz[n++] = Math.min(z, 30);
      }
      centers.clearUpdateRanges();
      if (ns) centers.addUpdateRange(0, ns);
      centers.needsUpdate = true;
      shadowGeo.setDrawRange(0, ns / 3);
      tint.clearUpdateRanges();
      if (n) tint.addUpdateRange(0, n / 3);
      tint.needsUpdate = true;
      slope.clearUpdateRanges();
      if (n) slope.addUpdateRange(0, (n / 3) * 2);
      slope.needsUpdate = true;
      geo.setDrawRange(0, n / 3);
      attr.clearUpdateRanges();
      if (n) attr.addUpdateRange(0, n);
      attr.needsUpdate = true;
      tool.visible = shade.visible = visible;
      tool.scale.set(sweep ? SIZE + 30 : 248, sweep ? 40 : 33, 1);
      tool.rotation.z = sweep ? 0 : -angle;
      tool.position.set(sweep ? SIZE / 2 : x + c * 124, SIZE - (sweep ? y - 20 : y + s * 124), 3);
      shade.scale.copy(tool.scale);
      shade.rotation.copy(tool.rotation);

      shade.material.opacity = 0.17 - lift * 0.09;
      shade.position.set(tool.position.x + 3 + lift * 4, tool.position.y - 5 - lift * 7, 2);
      renderer.render(scene, camera);
    },
  };
}
