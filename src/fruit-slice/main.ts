import './fruitSlice.css';
import * as THREE from 'three';
import { generateSeed } from '../engine/prng';
import { SliceAudio } from './audio';
import { FRUITS } from './catalog';
import { dailyId, duelUrl, MAX_SCORE, parseDuel, rankTitle, ratioText, shareText, SHOTS, TIME_LIMIT, verdict, type Shot } from './challenge';
import { QualityGovernor } from './quality';
import { loadProgress, recordFruit, saveProgress } from './progress';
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

const progress = loadProgress(localStorage);
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

function renderBook(): void {
  const found = FRUITS.filter((f) => progress.seen[f.id]).length;
  const gold = FRUITS.filter((f) => progress.gold[f.id]).length;
  $('book-count').textContent = `${found}/${FRUITS.length}`;
  $('book-title').textContent = `水果圖鑑 ${found}/${FRUITS.length}，金色 ${gold}/${FRUITS.length}`;
  $('book-list').innerHTML = FRUITS.map((f) => {
    const n = progress.seen[f.id];
    if (!n) return '<li class="is-unknown"><i></i><b>還沒遇到</b></li>';
    const style = `--skin:${hex(f.colors[0])};--flesh:${hex(f.colors[2])}`;
    return `<li class="${progress.gold[f.id] ? 'is-gold' : ''}" style="${style}"><i></i><b>${f.zh}</b><span>切過 ${n} 顆</span></li>`;
  }).join('');
}

/** 目標比例的長條示意：小塊在左 */
function renderGoal(index: number, target: number): void {
  $('challenge-hud').className = '';
  document.querySelector<HTMLElement>('#challenge-bar b')!.hidden = true;
  $('challenge-step').textContent = `第 ${index + 1} 刀，共 ${SHOTS} 刀`;
  $('challenge-goal').textContent = target === 50 ? '切成一半' : `切成 ${ratioText(target)}`;
  document.querySelector<HTMLElement>('#challenge-bar i')!.style.width = `${target}%`;
}

/** 結果直接寫在題目面板上，並在比例條標出實際切到的位置，一眼看出差多少 */
function showVerdict(shot: Shot): void {
  $('challenge-hud').className = shot.score === 100 ? 'is-done is-perfect' : 'is-done';
  $('challenge-step').textContent =
    shot.actual === null ? `目標 ${ratioText(shot.target)}，時間到` : `目標 ${ratioText(shot.target)}，你切 ${ratioText(shot.actual, 1)}`;
  $('challenge-goal').innerHTML = `${verdict(shot)}<i>+${shot.score}</i>`;
  const needle = document.querySelector<HTMLElement>('#challenge-bar b')!;
  needle.hidden = shot.actual === null;
  if (shot.actual !== null) needle.style.left = `${shot.actual}%`;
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
    sync: params.get('debug') === '1' && params.get('manual') === '1',
    onAim(index, target) {
      $('challenge-hud').hidden = false;
      renderGoal(index, target);
      setHint(index === 0 ? '在水果上畫一條線，一刀定生死' : '');
    },
    onMiss() {
      setHint('沒切到，再畫一次');
    },
    onShot(shot) {
      setHint('');
      showVerdict(shot);
    },
    onFinish(shots) {
      leaveChallenge();
      showResult(shots);
    },
    onFruit(kind, count, golden) {
      const isNew = recordFruit(progress, kind.id, golden);
      saveProgress(localStorage, progress);
      renderBook();
      label.classList.toggle('is-gold', golden);
      label.innerHTML = `<b>${golden ? '金色' : ''}${kind.zh}</b><span>${kind.en}</span><i>${isNew ? '圖鑑新發現！' : `第 ${count} 顆`}</i>`;
      label.classList.remove('is-on');
      void label.offsetWidth;
      label.classList.add('is-on');
    },
    onIdle(waiting) {
      if (waiting && !slashed && !box.inChallenge && !hint.textContent) setHint('在水果上畫一刀，或按「下一顆」');
    },
  });
  await box.prepare((r) => ($('fruit-progress').style.width = `${Math.round(r * 100)}%`));
  $('fruit-loading').classList.add('is-done');

  // ── 平分挑戰 ──
  const result = $<HTMLDialogElement>('challenge-result');
  const book = $<HTMLDialogElement>('fruit-book');
  const challengeButton = $<HTMLButtonElement>('btn-challenge');
  let lastShots: Shot[] = [];
  /** 朋友下的戰帖；打完一次就收起來 */
  let duel = parseDuel(params);
  let puzzleId = 0;
  const playedToday = () => progress.daily.id === dailyId(Date.now());
  const idleLabel = () => (duel ? '接受戰帖' : playedToday() ? '平分挑戰' : '今日挑戰');
  challengeButton.textContent = idleLabel();
  if (duel) setHint(`朋友切了 ${duel.score} 分，按「接受戰帖」切同一組水果`);
  function leaveChallenge(): void {
    document.body.classList.remove('is-challenge');
    challengeButton.textContent = idleLabel();
    $('challenge-hud').hidden = true;
    setHint('');
  }
  function toggleChallenge(): void {
    if (box.inChallenge) {
      box.stopChallenge();
      leaveChallenge();
      return;
    }
    result.close();
    document.body.classList.add('is-challenge');
    challengeButton.textContent = '結束挑戰';
    setHint('');
    puzzleId = duel?.id ?? (playedToday() ? 1 + (generateSeed() % 9_999_999) : dailyId(Date.now()));
    box.startChallenge(puzzleId);
  }
  function showResult(shots: Shot[]): void {
    lastShots = shots;
    const total = shots.reduce((sum, s) => sum + s.score, 0);
    const record = total > progress.best;
    if (record) progress.best = total;
    const daily = puzzleId === dailyId(Date.now()) && !playedToday();
    if (daily) progress.daily = { id: puzzleId, score: total };
    saveProgress(localStorage, progress);
    $('result-title').textContent = rankTitle(total);
    $('result-score').innerHTML = `<b>${total}</b> / ${MAX_SCORE}`;
    const notes = [record ? '個人新紀錄！' : `個人最佳 ${progress.best}`];
    if (duel) {
      const gap = total - duel.score;
      notes.unshift(gap > 0 ? `贏朋友 ${gap} 分！` : gap < 0 ? `輸朋友 ${-gap} 分` : '跟朋友平手');
      duel = null;
    } else if (daily) notes.unshift('今日挑戰完成，明天換新題');
    challengeButton.textContent = idleLabel();
    $('result-best').textContent = notes.join('　');
    $('result-list').innerHTML = shots
      .map((s) => `<li><b>${s.kind.zh}</b><span>目標 ${ratioText(s.target)}</span><span>${s.actual === null ? '沒切' : ratioText(s.actual, 1)}</span><i>${s.score}</i></li>`)
      .join('');
    $('result-copy').textContent = '複製戰帖';
    if (!result.open) result.showModal();
  }
  challengeButton.onclick = toggleChallenge;
  $('result-again').onclick = toggleChallenge;
  $('result-close').onclick = () => result.close();
  $('result-copy').onclick = async () => {
    const text = shareText(lastShots, duelUrl(location.origin + location.pathname, { id: puzzleId, score: lastShots.reduce((sum, s) => sum + s.score, 0) }));
    try {
      await navigator.clipboard.writeText(text);
      $('result-copy').textContent = '已複製';
    } catch {
      prompt('請手動複製戰績', text);
    }
  };
  const openBook = () => {
    renderBook();
    if (book.open) book.close();
    else if (!box.inChallenge) book.showModal();
  };
  $('btn-book').onclick = openBook;
  $('book-close').onclick = () => book.close();
  for (const dialog of [result, book]) dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());
  renderBook();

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
    if (result.open || book.open) return;
    if (e.key === ' ') {
      e.preventDefault();
      box.next();
    } else if (e.key === 'a' || e.key === 'A') setAuto(!box.auto);
    else if (e.key === 'm' || e.key === 'M') setSound(!audio.enabled);
    else if (e.key === 'c' || e.key === 'C') toggleChallenge();
    else if (e.key === 'b' || e.key === 'B') openBook();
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
  const timeBar = document.querySelector<HTMLElement>('#challenge-time i')!;
  const marks = $('challenge-marks');
  const spot = new THREE.Vector3();
  /** 讓百分比標籤跟著水果塊移動 */
  const updateOverlay = () => {
    const left = box.timeLeft;
    timeBar.style.transform = `scaleX(${left === null ? 0 : Math.max(0, left / TIME_LIMIT)})`;
    timeBar.classList.toggle('is-late', left !== null && left < 4);
    while (marks.childElementCount > box.marks.length) marks.lastElementChild!.remove();
    box.marks.forEach(({ mesh, share }, i) => {
      const el = (marks.children[i] as HTMLElement | undefined) ?? marks.appendChild(document.createElement('b'));
      mesh.geometry.boundingSphere ?? mesh.geometry.computeBoundingSphere();
      spot.copy(mesh.geometry.boundingSphere!.center).applyMatrix4(mesh.matrixWorld).project(box.stage.camera);
      const text = `${share.toFixed(1)}%`;
      if (el.textContent !== text) el.textContent = text;
      el.style.transform = `translate(${((spot.x + 1) / 2) * host.clientWidth}px, ${((1 - spot.y) / 2) * host.clientHeight}px) translate(-50%, -50%)`;
    });
  };
  if (params.get('debug') === '1') Object.assign(window, { fruitOverlay: updateOverlay });
  const governor = new QualityGovernor();
  let last = performance.now();
  const frame = (now: number) => {
    const level = governor.sample(now - last);
    if (level !== null) box.stage.setQuality(level);
    box.update((now - last) / 1000);
    last = now;
    box.render();
    updateOverlay();
    requestAnimationFrame(frame);
  };
  // debug 模式的 manual=1 由測試程式自行推進畫格
  if (!(params.get('debug') === '1' && params.get('manual') === '1')) requestAnimationFrame(frame);
}

start().catch((error: unknown) => {
  console.error(error);
  $('fruit-loading').innerHTML = '<p>無法啟動 3D 畫面。請確認瀏覽器已開啟 WebGL 2 與硬體加速，再重新整理。</p>';
});
