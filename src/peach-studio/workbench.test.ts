import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Workbench } from './workbench';

function fixture() {
  const camera = new T.OrthographicCamera();
  const layers: number[] = [];
  const renderer = {
    domElement: { width: 360, height: 640 },
    render: () => layers.push(camera.layers.mask),
    copyFramebufferToTexture: vi.fn<(image: T.FramebufferTexture) => void>(),
  };
  const bench = new Workbench(
    renderer as unknown as T.WebGLRenderer,
    new T.Scene(),
    camera,
  );
  return { renderer, bench, layers };
}

describe('Peach Studio background cache', () => {
  it('renders tools every frame but captures the desk only on changes', () => {
    const { renderer, bench, layers } = fixture();
    bench.render();
    bench.render();
    bench.invalidate();
    bench.invalidate();
    bench.render();
    expect(layers).toEqual([1, 2, 2, 1, 2]);
    expect(renderer.copyFramebufferToTexture).toHaveBeenCalledTimes(2);
  });

  it('releases the previous texture on rotation and context loss', () => {
    const { renderer, bench } = fixture();
    const captures = renderer.copyFramebufferToTexture.mock.calls;
    bench.render();
    const old = vi.spyOn(captures[0][0], 'dispose');
    renderer.domElement = { width: 640, height: 360 };
    bench.render();
    expect(old).toHaveBeenCalledOnce();
    expect(captures[1][0].image).toMatchObject(renderer.domElement);
    const rotated = vi.spyOn(captures[1][0], 'dispose');
    bench.release();
    bench.render();
    expect(rotated).toHaveBeenCalledOnce();
    expect(captures[2][0]).not.toBe(captures[1][0]);
  });

  it('does not allocate a framebuffer while the viewport is empty', () => {
    const { renderer, bench, layers } = fixture();
    renderer.domElement.width = 0;
    bench.render();
    expect(layers).toEqual([]);
    renderer.domElement.width = 320;
    bench.render();
    expect(layers).toEqual([1, 2]);
  });
});
