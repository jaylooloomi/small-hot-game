import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, MATCH_DURATION, RESPAWN_DELAY, INVINCIBLE_DURATION } from '../src/game.js';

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
