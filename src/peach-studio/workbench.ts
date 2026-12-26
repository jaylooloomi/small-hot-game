import * as T from 'three';

// The orthographic camera never moves between resizes. Store the resolved
// screen pixels of the desk and workpiece until their composition changes.
export class Workbench {
  private image?: T.FramebufferTexture;
  private stale = true;
  private readonly screen = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { pixels: { value: null } },
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:
        'uniform sampler2D pixels; void main(){gl_FragColor=texelFetch(pixels,ivec2(gl_FragCoord.xy),0);}',
      depthWrite: false,
      depthTest: false,
    }),
  );
  constructor(
    private renderer: T.WebGLRenderer,
    private scene: T.Scene,
    private camera: T.Camera,
  ) {
    this.screen.frustumCulled = false;
    this.screen.layers.set(1);
    this.screen.renderOrder = -1000;
    scene.add(this.screen);
  }
  invalidate() {
    this.stale = true;
  }
  release() {
    this.image?.dispose();
    this.image = undefined;
    this.screen.material.uniforms.pixels.value = null;
    this.stale = true;
  }
  render() {
    const { renderer, scene, camera } = this;
    const { width, height } = renderer.domElement;
    if (!width || !height) return;
    if (
      !this.image ||
      this.image.image.width !== width ||
      this.image.image.height !== height
    ) {
      this.image?.dispose();
      this.image = new T.FramebufferTexture(width, height);
      this.screen.material.uniforms.pixels.value = this.image;
      this.stale = true;
    }
    if (this.stale) {
      camera.layers.set(0);
      renderer.render(scene, camera);
      renderer.copyFramebufferToTexture(this.image);
      this.stale = false;
    }
    camera.layers.set(1);
    renderer.render(scene, camera);
  }
}
