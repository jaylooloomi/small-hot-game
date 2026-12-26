import { describe, expect, it } from 'vitest';
import { HeldInput, duelPads, touchTarget } from './input';
import { parseBest, parseSeen } from './storage';

describe('雙人觸控區與畫面按鍵對齊', () => {
  it.each([
    [844, false], [667, false], [1366, false], [1920, false], [390, true], [320, true],
  ])('寬 %i（直式 %s）：四個按鍵的中心與左右邊緣都走向自己的方向', (w, portrait) => {
    const got = duelPads(w, portrait).flatMap((p) => [p.left + 2, p.left + p.width / 2, p.left + p.width - 2].map((x) => touchTarget(x, w, true, portrait)));
    const want = [[0, -1], [0, 1], [1, -1], [1, 1]].flatMap(([player, dir]) => Array.from({ length: 3 }, () => ({ player, dir })));
    expect(got).toEqual(want);
  });

  it('手指滑過中線仍屬於原本的玩家', () => {
    expect(touchTarget(800, 844, true, false, 0)).toEqual({ player: 0, dir: 1 });
    expect(touchTarget(20, 844, true, false, 1)).toEqual({ player: 1, dir: -1 });
  });

  it('單人維持左右各半', () => {
    expect([10, 421, 423, 830].map((x) => touchTarget(x, 844, false, false).dir)).toEqual([-1, -1, 1, 1]);
  });
});

describe('最後按下的優先，放開後回到還按著的', () => {
  it('觸控後按鍵盤', () => {
    const h = new HeldInput();
    h.pointerDown(1, 0, -1);
    h.keyDown('KeyD');
    expect(h.dir(0, false)).toBe(1);
    h.keyDown('KeyD', true);
    h.keyUp('KeyD');
    expect(h.dir(0, false)).toBe(-1);
    h.pointerUp(1);
    expect(h.dir(0, false)).toBe(0);
  });

  it('鍵盤後按觸控、鍵盤長按的重複事件不搶回優先', () => {
    const h = new HeldInput();
    h.keyDown('KeyD');
    h.pointerDown(1, 0, -1);
    h.keyDown('KeyD', true);
    expect(h.dir(0, false)).toBe(-1);
    h.pointerUp(1);
    expect(h.dir(0, false)).toBe(1);
  });

  it('雙人各自計算，互不影響', () => {
    const h = new HeldInput();
    h.pointerDown(1, 0, -1);
    h.pointerDown(2, 1, 1);
    h.keyDown('KeyD');
    h.keyDown('ArrowLeft');
    expect([h.dir(0, true), h.dir(1, true)]).toEqual([1, -1]);
    h.keyUp('ArrowLeft');
    expect([h.dir(0, true), h.dir(1, true)]).toEqual([1, 1]);
  });
});

describe('本機存檔損壞時回到預設值', () => {
  it.each([null, '', 'null', '{', '5', '"x"', '[]', '{}', '{"floor":3}', '{"floor":"9","score":1}', '{"floor":-1,"score":2}', '{"floor":null,"score":2}', '{"floor":1e999,"score":2}'])('best = %s', (raw) => {
    expect(parseBest(raw)).toEqual({ floor: 0, score: 0 });
  });
  it.each([null, 'null', '{', '3', '[1]', '"x"', '{"spike":"2"}', '{"spike":null}', '{"hack":2}'])('seen = %s', (raw) => {
    expect(parseSeen(raw)).toEqual({});
  });
  it('正常資料照常讀取', () => {
    expect(parseBest('{"floor":41,"score":551}')).toEqual({ floor: 41, score: 551 });
    expect(parseSeen('{"spike":2,"bounce":3}')).toEqual({ spike: 2, bounce: 3 });
  });
});
