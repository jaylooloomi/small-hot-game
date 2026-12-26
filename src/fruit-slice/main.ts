import './fruitSlice.css';
import * as THREE from 'three';
import { generateSeed } from '../engine/prng';
import { SliceAudio } from './audio';
import { FruitSandbox } from './sandbox';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);
const host = $('fruit-stage');
const label = $('fruit-name');
const hint = $('fruit-hint');
const line = document.querySelector<SVGLineElement>('#fruit-trail line')!;

function setHint(text: string): void {
  hint.textContent = text;
  hint.classList.toggle('is-on', !!text);
}

async function start(): Promise<void> {
  const { default: RAPIER } = await import('@dimforge/rapier3d-compat');
  await RAPIER.init();
  const audio = new SliceAudio();
  let slashed = false;
  const seedParam = Number(params.get('seed'));
  const box = new FruitSandbox(host, RAPIER, audio, {
    seed: seedParam > 0 ? seedParam : generateSeed(),
    first: params.get('fruit') ?? undefined,
    onFruit(kind, count) {
      label.innerHTML = `<b>${kind.zh}</b><span>${kind.en}</span><i>第 ${count} 顆</i>`;
      label.classList.remove('is-on');
      void label.offsetWidth;
      label.classList.add('is-on');
    },
    onIdle(waiting) {
      if (waiting && !slashed && !hint.textContent) setHint('在水果上畫一刀，或按「下一顆」');
    },
  });
  await box.prepare((r) => ($('fruit-progress').style.width = `${Math.round(r * 100)}%`));
  $('fruit-loading').classList.add('is-done');

  // ── 按鈕與快捷鍵 ──
  const autoButton = $<HTMLButtonElement>('btn-auto');
  const soundButton = $<HTMLButtonElement>('btn-sound');
  const setAuto = (on: boolean) => {
    box.auto = on;
    autoButton.setAttribute('aria-pressed', String(on));
    autoButton.textContent = on ? '自動循環：開' : '自動循環：關';
    setHint(on ? '' : '在水果上畫一刀，或按「下一顆」');
  };
  const setSound = (on: boolean) => {
    audio.setEnabled(on);
    soundButton.setAttribute('aria-pressed', String(on));
    soundButton.textContent = on ? '音效：開' : '音效：關';
  };
  const toggleUi = () => document.body.classList.toggle('is-clean');
  autoButton.onclick = () => setAuto(!box.auto);
  soundButton.onclick = () => setSound(!audio.enabled);
  $('btn-next').onclick = () => box.next();
  $('btn-hide').onclick = toggleUi;
  addEventListener('pointerdown', () => audio.unlock());
  addEventListener('keydown', (e) => {
    audio.unlock();
    if (e.repeat || e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return;
    if (e.key === ' ') {
      e.preventDefault();
      box.next();
    } else if (e.key === 'a' || e.key === 'A') setAuto(!box.auto);
    else if (e.key === 'm' || e.key === 'M') setSound(!audio.enabled);
    else if (e.key === 'h' || e.key === 'H') toggleUi();
  });
  if (params.get('ui') === '0') document.body.classList.add('is-clean');
  if (params.get('auto') === '0') setAuto(false);

  // ── 畫線切割／點選水果 ──
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.35);
  const aim = (x: number, y: number) => {
    const r = host.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), box.stage.camera);
  };
  let from: { x: number; y: number; id: number } | null = null;
  const endTrail = () => {
    from = null;
    line.classList.remove('is-on');
  };
  host.addEventListener('pointerdown', (e) => {
    if (from) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId };
    host.setPointerCapture(e.pointerId);
  });
  host.addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== from.id) return;
    line.classList.add('is-on');
    line.setAttribute('x1', String(from.x));
    line.setAttribute('y1', String(from.y));
    line.setAttribute('x2', String(e.clientX));
    line.setAttribute('y2', String(e.clientY));
  });
  host.addEventListener('pointerup', (e) => {
    if (!from || e.pointerId !== from.id) return;
    const start = from;
    endTrail();
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 16) {
      aim(e.clientX, e.clientY);
      const kind = box.choose(ray);
      if (kind) {
        setHint(`下一顆：${kind.zh}`);
        setTimeout(() => setHint(''), 1800);
      }
      return;
    }
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    aim(start.x, start.y);
    const okA = ray.ray.intersectPlane(plane, a);
    aim(e.clientX, e.clientY);
    if (okA && ray.ray.intersectPlane(plane, b) && box.slash(a, b)) {
      slashed = true;
      setHint('');
    }
  });
  host.addEventListener('pointercancel', endTrail);
  addEventListener('resize', () => box.stage.resize());

  if (params.get('debug') === '1') Object.assign(window, { fruitSandbox: box });
  let last = performance.now();
  const frame = (now: number) => {
    box.update((now - last) / 1000);
    last = now;
    box.render();
    requestAnimationFrame(frame);
  };
  // debug 模式的 manual=1 由測試程式自行推進畫格
  if (!(params.get('debug') === '1' && params.get('manual') === '1')) requestAnimationFrame(frame);
}

start().catch((error: unknown) => {
  console.error(error);
  $('fruit-loading').innerHTML = '<p>無法啟動 3D 畫面。請確認瀏覽器已開啟 WebGL 2 與硬體加速，再重新整理。</p>';
});
