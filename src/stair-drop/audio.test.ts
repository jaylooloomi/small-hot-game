import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StairDropAudio } from './audio';

const param = () => ({ value: 0, setTargetAtTime: () => undefined });
const node = () => ({ gain: param(), threshold: param(), connect: () => undefined });
let ctx: FakeContext;
class FakeContext {
  state = 'running';
  sampleRate = 100;
  currentTime = 0;
  destination = {};
  constructor() {
    ctx = this; // eslint-disable-line
  }
  createDynamicsCompressor = node;
  createGain = node;
  createBuffer = () => ({ getChannelData: () => new Float32Array(50) });
  // 真實瀏覽器的狀態切換是非同步的
  async resume() {
    await Promise.resolve();
    this.state = 'running';
  }
  async suspend() {
    await Promise.resolve();
    this.state = 'suspended';
  }
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('暫停期間的音訊', () => {
  beforeEach(() => vi.stubGlobal('window', { AudioContext: FakeContext, localStorage: { getItem: () => null, setItem: () => undefined } }));
  afterEach(() => vi.unstubAllGlobals());

  it('暫停時切畫質或連按 M 兩次都不會恢復，按繼續才恢復', async () => {
    const a = new StairDropAudio();
    a.unlock();
    a.suspend();
    await settle();
    a.unlock(); // 畫質按鈕
    await settle();
    expect(ctx.state).toBe('suspended');
    for (const m of [true, false]) {
      a.unlock();
      a.setMuted(m);
      await settle();
      expect(ctx.state).toBe('suspended');
    }
    a.resume();
    await settle();
    expect(ctx.state).toBe('running');
  });

  it('剛繼續又立刻暫停，最後仍是暫停', async () => {
    const a = new StairDropAudio();
    a.unlock();
    a.suspend();
    await settle();
    a.resume();
    a.suspend();
    await settle();
    expect(ctx.state).toBe('suspended');
  });

  it('暫停中才第一次建立音訊，也不會發出聲音', async () => {
    const a = new StairDropAudio();
    a.suspend();
    a.unlock();
    await settle();
    expect(ctx.state).toBe('suspended');
  });
});
