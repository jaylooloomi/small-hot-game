# SERPENT//APEX — 雙人 3D 貪食蛇

線上試玩：https://jaylooloomi.github.io/stream-playbox/serpent-apex/

由 OpenCode（Hy4.1 Flash）以 Three.js 製作。

## 雙人玩法

1. 點選「2P · VERSUS」，再按 Enter 開始。
2. 玩家一：WASD 移動、左 Shift 加速。
3. 玩家二：方向鍵移動、空白鍵加速。

## 目前狀態（早期可玩版）

- 目前是「活到最後的人獲勝」，90 秒搶分賽尚未完成。
- 場上食物偏少、介面多為英文、部分電腦幀率偏低。
- 修正版完成後會更新同一個網址。

## 開發

```bash
npm install
npx vite
```

`public/serpent-apex/index.html` 是打包後的單一檔案；修改這裡的原始碼後需要重新打包並更新該檔。
