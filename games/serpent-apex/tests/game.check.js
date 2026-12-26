import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Game,
  MATCH_DURATION,
  RESPAWN_DELAY,
  INVINCIBLE_DURATION,
  BLADE_DURATION,
  BLADE_MIN_SURVIVOR_LEN,
  SPIN_REACTION_DURATION,
} from '../src/game.js';
import { BOT_DIFFICULTY, decideBotAction } from '../src/ai.js';

function startVersus() {
  const events = [];
  const game = new Game((type, data = {}) => events.push({ type, data }));
  game.start('classic', 'standard', true);
  assert.equal(game.status, 'countdown');
  game.update(3.1);
  assert.equal(game.status, 'playing');
  return { game, events };
}

function readyAndStep(game, playerIds = [0, 1]) {
  for (const id of playerIds) {
    const p = game.players[id];
    p.stepAccum = p.stepDuration;
  }
  game.stepAll();
}

test('90 秒結束：時間到即結算，依分數決定勝者', () => {
  const { game, events } = startVersus();
  for (let i = 0; i < 1000 && game.status === 'playing'; i++) {
    game.players[0].score = 120;
    game.players[1].score = 80;
    game.update(0.1);
  }
  assert.equal(game.status, 'over');
  assert.equal(game.elapsed, MATCH_DURATION);
  assert.equal(game.winner, 0);
  assert.ok(events.some((e) => e.type === 'matchEnd'));
  assert.ok(events.some((e) => e.type === 'tenSeconds'));
});

test('撞擊扣分與重生：扣分、遺體散成食物、2 秒後於安全位置重生', () => {
  const { game, events } = startVersus();
  const p = game.players[0];
  p.score = 200;
  p.cells[0] = { x: 20, z: 10 };
  p.dir = { x: 1, z: 0 };
  readyAndStep(game, [0]);
  assert.equal(p.score, 150);
  assert.equal(p.alive, false);
  assert.equal(p.respawnTimer, RESPAWN_DELAY);
  assert.equal(p.cause, 'wall');
  const crashEvent = events.find((e) => e.type === 'crash');
  assert.ok(crashEvent);
  assert.equal(crashEvent.data.penalty, 50);
  assert.ok(crashEvent.data.scattered.length > 0);
  assert.ok(game.foods.filter((f) => f.scatter).length > 0);
  for (let i = 0; i < 22; i++) game.update(0.1);
  assert.equal(p.alive, true);
  assert.equal(p.cells.length, 5);
  assert.ok(p.invincibleTimer > 0);
  assert.ok(events.some((e) => e.type === 'respawn'));
});

test('無敵：重生後短時間內碰撞不扣分也不再次崩解', () => {
  const { game } = startVersus();
  const p = game.players[0];
  p.score = 100;
  p.cells[0] = { x: 20, z: 10 };
  p.dir = { x: 1, z: 0 };
  readyAndStep(game, [0]);
  for (let i = 0; i < 21; i++) game.update(0.1);
  assert.equal(p.alive, true);
  assert.ok(p.invincibleTimer > 0);
  const scoreBefore = p.score;
  const crashesBefore = p.crashes;
  p.cells[0] = { x: 20, z: 10 };
  p.dir = { x: 1, z: 0 };
  readyAndStep(game, [0]);
  assert.equal(p.alive, true);
  assert.equal(p.score, scoreBefore);
  assert.equal(p.crashes, crashesBefore);
  assert.ok(p.invincibleTimer <= INVINCIBLE_DURATION);
});

test('頭對頭：同格對撞時雙方扣分重生，對戰不結束', () => {
  const { game } = startVersus();
  const [a, b] = game.players;
  a.score = 80;
  b.score = 60;
  a.cells = [{ x: 9, z: 10 }, { x: 8, z: 10 }, { x: 7, z: 10 }, { x: 6, z: 10 }, { x: 5, z: 10 }];
  b.cells = [{ x: 11, z: 10 }, { x: 12, z: 10 }, { x: 13, z: 10 }, { x: 14, z: 10 }, { x: 15, z: 10 }];
  a.dir = { x: 1, z: 0 };
  b.dir = { x: -1, z: 0 };
  readyAndStep(game, [0, 1]);
  assert.equal(a.alive, false);
  assert.equal(b.alive, false);
  assert.equal(a.score, 60);
  assert.equal(b.score, 45);
  assert.equal(a.cause, 'headOn');
  assert.equal(b.cause, 'headOn');
  assert.equal(game.status, 'playing');
});

test('同時搶食：兩蛇同一步進入同一食物，雙方均得分', () => {
  const { game } = startVersus();
  const [a, b] = game.players;
  a.cells = [{ x: 9, z: 10 }, { x: 8, z: 10 }, { x: 7, z: 10 }, { x: 6, z: 10 }, { x: 5, z: 10 }];
  b.cells = [{ x: 11, z: 10 }, { x: 12, z: 10 }, { x: 13, z: 10 }, { x: 14, z: 10 }, { x: 15, z: 10 }];
  a.dir = { x: 1, z: 0 };
  b.dir = { x: -1, z: 0 };
  game.foods = [{ slot: 0, x: 10, z: 10, type: 'energy', age: 1, life: 0, maxLife: 0 }];
  readyAndStep(game, [0, 1]);
  assert.ok(a.score > 0);
  assert.ok(b.score > 0);
  assert.equal(a.score, b.score);
});

test('平手：90 秒結束時分數相同則判平手', () => {
  const { game } = startVersus();
  for (let i = 0; i < 1000 && game.status === 'playing'; i++) {
    game.players[0].score = 100;
    game.players[1].score = 100;
    game.update(0.1);
  }
  assert.equal(game.status, 'over');
  assert.equal(game.players[0].score, game.players[1].score);
  assert.equal(game.winner, 'draw');
});

test('散落食物設上限且會逾期消失', () => {
  const { game } = startVersus();
  for (let n = 0; n < 10; n++) {
    const p = game.players[n % 2];
    if (!p.alive) {
      p.respawnTimer = 0;
      game.respawn(p);
    }
    p.cells[0] = { x: 20, z: 10 };
    p.dir = { x: 1, z: 0 };
    readyAndStep(game, [p.id]);
    assert.ok(game.foods.filter((f) => f.scatter).length <= 8);
  }
  assert.ok(game.foods.length <= 13);
  for (const p of game.players) {
    p.stepDuration = 999;
    p.stepAccum = 0;
    p.respawnTimer = 999;
    p.alive = false;
  }
  for (let i = 0; i < 70; i++) game.update(0.1);
  assert.equal(game.foods.filter((f) => f.scatter).length, 0);
});

test('至少 5 個食物：雙人模式隨時維持不少於 5 個基礎食物', () => {
  const { game } = startVersus();
  assert.ok(game.foods.length >= 5);
  for (let i = 0; i < 300 && game.status === 'playing'; i++) {
    game.update(0.1);
    assert.ok(game.foods.filter((f) => f.slot >= 0).length >= 5);
    assert.ok(game.foods.length >= 5);
  }
  const p = game.players[0];
  p.score = 100;
  p.cells[0] = { x: 20, z: 10 };
  p.dir = { x: 1, z: 0 };
  readyAndStep(game, [0]);
  assert.ok(game.foods.length >= 5);
});

test('刀光開啟：每局每人限用 1 次，持續 3.5 秒且重生不重置次數', () => {
  const { game, events } = startVersus();
  game.modeKey = 'wrap';
  const p = game.players[0];
  assert.equal(p.bladeCharges, 1);
  assert.equal(game.activateBlade(0), true);
  assert.equal(p.bladeCharges, 0);
  assert.equal(p.bladeTimer, BLADE_DURATION);
  assert.equal(game.activateBlade(0), false);
  assert.ok(events.some((e) => e.type === 'bladeStart' && e.data.playerId === 0));

  // 時間到自動收刀
  for (let i = 0; i < 40; i++) game.update(0.1);
  assert.equal(p.bladeTimer, 0);
  assert.ok(events.some((e) => e.type === 'bladeEnd' && e.data.playerId === 0));

  // 死亡重生後次數依然為 0
  game.modeKey = 'classic';
  game.spinPhase = null;
  game.foods = game.foods.filter((f) => f.type !== 'spin');
  p.cells[0] = { x: 20, z: 10 };
  p.dir = { x: 1, z: 0 };
  readyAndStep(game, [0]);
  for (let i = 0; i < 24; i++) {
    if (game.spinPhase) game.spinPhase = null;
    game.update(0.1);
  }
  assert.equal(p.alive, true);
  assert.equal(p.bladeCharges, 0);
});

test('刀光斬斷對手身體：己方不死、對手變短且斷尾爆成高分能量球', () => {
  const { game, events } = startVersus();
  const [a, b] = game.players;
  a.score = 40;
  b.score = 200;
  // B 長度 7 節，橫向排在 z=10
  b.cells = [
    { x: 13, z: 10 }, { x: 12, z: 10 }, { x: 11, z: 10 },
    { x: 10, z: 10 }, { x: 9, z: 10 }, { x: 8, z: 10 }, { x: 7, z: 10 },
  ];
  b.dir = { x: 1, z: 0 };
  // A 從上方直切撞向 B 的第 3 節 (10,10)
  a.cells = [
    { x: 10, z: 9 }, { x: 10, z: 8 }, { x: 10, z: 7 }, { x: 10, z: 6 }, { x: 10, z: 5 },
  ];
  a.dir = { x: 0, z: 1 };
  assert.equal(game.activateBlade(0), true);

  readyAndStep(game, [0]);

  assert.equal(a.alive, true);
  assert.equal(b.alive, true);
  assert.equal(a.bladeTimer, 0);
  assert.equal(a.slashes, 1);
  assert.equal(b.cells.length, 3); // 保留前 3 節，斷掉後 4 節
  assert.ok(b.cells.length >= BLADE_MIN_SURVIVOR_LEN);
  assert.ok(a.score > 40);
  assert.ok(b.score < 200);
  const slashEv = events.find((e) => e.type === 'bladeSlash');
  assert.ok(slashEv);
  assert.equal(slashEv.data.cutCount, 4);
  assert.ok(slashEv.data.dropped.length > 0);
});

test('刀光頭對頭：單方刀光劈飛對手；雙方同時刀光則互拼抵消皆存活', () => {
  // 單方開刀光
  {
    const { game, events } = startVersus();
    game.foods = game.foods.filter((f) => f.x !== 10 || f.z !== 10);
    const [a, b] = game.players;
    a.cells = [{ x: 9, z: 10 }, { x: 8, z: 10 }, { x: 7, z: 10 }, { x: 6, z: 10 }, { x: 5, z: 10 }];
    b.cells = [{ x: 11, z: 10 }, { x: 12, z: 10 }, { x: 13, z: 10 }, { x: 14, z: 10 }, { x: 15, z: 10 }];
    a.dir = { x: 1, z: 0 };
    b.dir = { x: -1, z: 0 };
    game.activateBlade(0);
    readyAndStep(game, [0, 1]);
    assert.equal(a.alive, true);
    assert.equal(b.alive, false);
    assert.equal(b.cause, 'slashedHead');
    assert.ok(events.some((e) => e.type === 'bladeHeadCut'));
  }

  // 雙方同時開刀光互拼
  {
    const { game, events } = startVersus();
    game.foods = game.foods.filter((f) => f.x !== 10 || f.z !== 10);
    const [a, b] = game.players;
    a.cells = [{ x: 9, z: 10 }, { x: 8, z: 10 }, { x: 7, z: 10 }, { x: 6, z: 10 }, { x: 5, z: 10 }];
    b.cells = [{ x: 11, z: 10 }, { x: 12, z: 10 }, { x: 13, z: 10 }, { x: 14, z: 10 }, { x: 15, z: 10 }];
    a.dir = { x: 1, z: 0 };
    b.dir = { x: -1, z: 0 };
    game.activateBlade(0);
    game.activateBlade(1);
    readyAndStep(game, [0, 1]);
    assert.equal(a.alive, true);
    assert.equal(b.alive, true);
    assert.equal(a.bladeTimer, 0);
    assert.equal(b.bladeTimer, 0);
    assert.ok(events.some((e) => e.type === 'bladeClash'));
  }
});

test('刀光劈碎水晶障礙：不扣分並獲得額外破陣獎勵', () => {
  const { game, events } = startVersus();
  const a = game.players[0];
  a.cells = [{ x: 9, z: 10 }, { x: 8, z: 10 }, { x: 7, z: 10 }, { x: 6, z: 10 }, { x: 5, z: 10 }];
  a.dir = { x: 1, z: 0 };
  game.foods = game.foods.filter((f) => f.x !== 10 || f.z !== 10);
  game.obstacles = [{ x: 10, z: 10, age: 3 }];
  game.activateBlade(0);
  readyAndStep(game, [0]);
  assert.equal(a.alive, true);
  assert.equal(game.obstacles.length, 0);
  assert.equal(a.score, 25);
  assert.ok(events.some((e) => e.type === 'bladeBreakObstacle'));
});

test('1P vs 電腦：三種難度（簡單／中等／困難）皆能自動閃牆吃球並完成 90 秒對戰', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    assert.ok(BOT_DIFFICULTY[diff]);
    const game = new Game();
    game.start('classic', 'standard', true, diff);
    assert.equal(game.isBotMatch, true);
    assert.equal(game.botDiff, diff);
    game.update(3.1);
    assert.equal(game.status, 'playing');

    // 讓 P1 保持原地不動只讓電腦自動跑 30 秒，確認電腦會自主吃分且正常推進
    for (let i = 0; i < 300 && game.status === 'playing'; i++) {
      game.update(0.1);
    }
    const bot = game.players[1];
    assert.ok(bot.eaten >= 1, `${diff} AI 應該在 30 秒內至少吃到 1 顆能量球`);
    assert.ok(bot.score > 0, `${diff} AI 應該取得正分數`);
  }
});

test('電腦 AI 安全避障：面對邊界牆壁時絕不主動撞牆', () => {
  const { game } = startVersus();
  game.botDiff = 'hard';
  const bot = game.players[1];
  // 將電腦置於最右側邊界 (20, 10) 且頭朝右，只能往上或往下
  bot.cells = [
    { x: 20, z: 10 }, { x: 19, z: 10 }, { x: 18, z: 10 }, { x: 17, z: 10 }, { x: 16, z: 10 },
  ];
  bot.dir = { x: 1, z: 0 };
  const decision = decideBotAction(game, 1, 'hard', () => 0.5);
  assert.ok(decision.dirName === 'up' || decision.dirName === 'down', `應轉向安全方向，實際為 ${decision.dirName}`);
});

test('電腦 AI 刀光判斷：困難 AI 在對手變長且靠近時主動啟動刀光斬斷對手', () => {
  const { game } = startVersus();
  game.botDiff = 'hard';
  const [p1, bot] = game.players;
  // P1 長度 7 節排在 z=10
  p1.cells = [
    { x: 13, z: 10 }, { x: 12, z: 10 }, { x: 11, z: 10 },
    { x: 10, z: 10 }, { x: 9, z: 10 }, { x: 8, z: 10 }, { x: 7, z: 10 },
  ];
  p1.dir = { x: 1, z: 0 };
  // 電腦在正上方距離 2 格處
  bot.cells = [
    { x: 10, z: 8 }, { x: 10, z: 7 }, { x: 10, z: 6 }, { x: 10, z: 5 }, { x: 10, z: 4 },
  ];
  bot.dir = { x: 0, z: 1 };
  bot.bladeCharges = 1;
  bot.bladeTimer = 0;

  const d1 = decideBotAction(game, 1, 'hard', () => 0.1);
  assert.equal(d1.activateBlade, true, '困難 AI 應該在有利距離啟動刀光');

  // 啟動後下一次決策應朝 P1 身體直切下去
  assert.equal(game.activateBlade(1), true);
  const d2 = decideBotAction(game, 1, 'hard', () => 0.1);
  assert.equal(d2.dirName, 'down', '刀光啟動後應朝對手身體斬下去');
});

test('2P 雙打回歸：吃滿門檻時水晶障礙只會生成一次，不會每步狂刷塞滿全場', () => {
  const { game, events } = startVersus();
  game.players[0].eaten = game.diff.hazardRate;
  // 連續推進 6 步但沒再吃到食物，障礙生成事件只能觸發 1 次
  for (let i = 0; i < 6; i++) {
    game.foods = game.foods.filter((f) => f.z !== game.players[0].cells[0].z && f.z !== game.players[1].cells[0].z);
    readyAndStep(game, [0, 1]);
  }
  const spawnCount = events.filter((e) => e.type === 'obstacleSpawn').length;
  assert.equal(spawnCount, 1, `門檻達成後應只生成 1 波障礙，實際生成 ${spawnCount} 波`);
  assert.ok(game.obstacles.length <= 2, `第一波障礙數不應超過 2 顆，實際為 ${game.obstacles.length}`);
});

test('2P 雙打回歸：對手本幀沒步進時，撞到對手靜止尾巴必須判撞擊而非穿模', () => {
  const { game } = startVersus();
  const [p1, p2] = game.players;
  // P2 靜止在 z=10，尾端在 (8,10)
  p2.cells = [
    { x: 12, z: 10 }, { x: 11, z: 10 }, { x: 10, z: 10 }, { x: 9, z: 10 }, { x: 8, z: 10 },
  ];
  p2.dir = { x: 1, z: 0 };
  // P1 加速先走一步撞向 P2 還沒離開的尾巴 (8,10)
  p1.cells = [
    { x: 8, z: 9 }, { x: 8, z: 8 }, { x: 8, z: 7 }, { x: 8, z: 6 }, { x: 8, z: 5 },
  ];
  p1.dir = { x: 0, z: 1 };
  game.foods = game.foods.filter((f) => f.x !== 8 || f.z !== 10);

  readyAndStep(game, [0]); // 只讓 P1 步進，P2 不步進
  assert.equal(p1.alive, false, 'P1 撞到 P2 靜止尾巴應判定碰撞');
  assert.equal(p1.cause, 'rival');
});

test('2P 雙打回歸：相鄰頭對頭互換位置且單方開刀光時只結算 1 次破擊分', () => {
  const { game, events } = startVersus();
  const [p1, p2] = game.players;
  p1.cells = [{ x: 10, z: 10 }, { x: 9, z: 10 }, { x: 8, z: 10 }, { x: 7, z: 10 }, { x: 6, z: 10 }];
  p2.cells = [{ x: 11, z: 10 }, { x: 12, z: 10 }, { x: 13, z: 10 }, { x: 14, z: 10 }, { x: 15, z: 10 }];
  p1.dir = { x: 1, z: 0 };
  p2.dir = { x: -1, z: 0 };
  game.foods = game.foods.filter((f) => f.z !== 10);
  game.activateBlade(1);

  readyAndStep(game, [0, 1]);
  assert.equal(p2.alive, true);
  assert.equal(p1.alive, false);
  assert.equal(p2.slashes, 1, '正面破擊只應計次 1 次');
  assert.equal(p2.score, 50, '正面破擊獎勵只應加 +50 一次');
  assert.equal(events.filter((e) => e.type === 'bladeHeadCut').length, 1);
});

test('2P 雙打回歸：倒數 3 秒期間可預輸入初始轉向，開局即刻順暢轉彎', () => {
  const game = new Game();
  game.start('classic', 'standard', true);
  assert.equal(game.status, 'countdown');
  assert.equal(game.queueDirection('down', 0), true);
  assert.equal(game.queueDirection('up', 1), true);
  game.update(3.1);
  assert.equal(game.status, 'playing');
  readyAndStep(game, [0, 1]);
  assert.deepEqual(game.players[0].dir, { x: 0, z: 1 });
  assert.deepEqual(game.players[1].dir, { x: 0, z: -1 });
});

test('反轉翻桌道具：吃到後整桌旋轉 90/180/270 度，轉完停頓 0.5 秒反應時間且可預輸入轉向', () => {
  const { game, events } = startVersus();
  const [p1] = game.players;
  p1.cells = [{ x: 9, z: 10 }, { x: 8, z: 10 }, { x: 7, z: 10 }, { x: 6, z: 10 }, { x: 5, z: 10 }];
  p1.dir = { x: 1, z: 0 };
  game.foods = [{ slot: 0, x: 10, z: 10, type: 'spin', age: 1, life: 10, maxLife: 11 }];

  readyAndStep(game, [0]);
  assert.equal(game.spinPhase, 'spinning');
  assert.ok([90, 180, 270].includes(game.spinDeltaDeg), `旋轉角度應為 90/180/270，實際 ${game.spinDeltaDeg}`);
  assert.ok(events.some((e) => e.type === 'tableSpinStart'));

  // 旋轉期間蛇身凍結、不前進且不扣比賽時間
  const headDuringSpin = { ...p1.cells[0] };
  const elapsedBefore = game.elapsed;
  for (let i = 0; i < 5; i++) game.update(0.1);
  assert.deepEqual(p1.cells[0], headDuringSpin);
  assert.equal(game.elapsed, elapsedBefore);

  // 跑完旋轉動畫，進入 0.5 秒反應停頓期
  for (let i = 0; i < 12 && game.spinPhase === 'spinning'; i++) game.update(0.1);
  assert.equal(game.spinPhase, 'reacting');
  assert.equal(game.spinReactionTimer, SPIN_REACTION_DURATION);
  assert.ok(events.some((e) => e.type === 'tableSpinReact'));

  // 反應期內可先預輸入新方向，且在 0.3 秒時仍維持凍結讓玩家反應
  assert.equal(game.queueDirection('down', 0), true);
  game.update(0.1);
  game.update(0.1);
  game.update(0.1);
  assert.equal(game.spinPhase, 'reacting');
  assert.deepEqual(p1.cells[0], headDuringSpin);

  // 滿 0.5 秒後恢復遊戲並執行預輸入的方向
  game.update(0.1);
  game.update(0.1);
  assert.equal(game.spinPhase, null);
  assert.ok(events.some((e) => e.type === 'tableSpinResume'));
});
