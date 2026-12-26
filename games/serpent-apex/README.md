# SERPENT//APEX — 雙人 3D 搶分貪食蛇

線上試玩：https://jaylooloomi.github.io/stream-playbox/serpent-apex/

由 OpenCode（Hy4.1 Flash）以 Three.js 製作。

## 玩法

- 主選單預設雙人，按空白鍵開始，倒數後開打。
- 一局 90 秒，分數高的贏，可以平手。
- 撞到牆、自己或對手會扣分，身體散成食物讓人搶，2 秒後重生並短暫無敵。
- 玩家一：WASD 移動、左 Shift 加速。
- 玩家二：方向鍵移動、空白鍵加速。
- C 切換視角、P 暫停。

## 開發

```bash
npm install
npx vite
npm test
npm run build
```

`npm run build` 會產生單一檔案 `dist/index.html`，複製到 `public/serpent-apex/index.html` 才會更新線上版。
