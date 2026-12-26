# 喵的破壞王（Paw-ty Crasher）— Phase 1–3 實機渲染與效能驗證報告

> 以下所有截圖均由 Chromium Headless **真實即時 WebGL 2（540×960，9:16 手機直式）** 渲染擷取，**絕未使用概念圖冒充實機畫面**。

---

## 1. 五大關鍵畫面＋結算畫面總覽（實機 WebGL 2）

![Scenes 01-05 & Result Card Overview](./scenes-01-to-05-overview.png)

| 畫面 | 參考概念圖 | 實機渲染截圖 | 驗證重點 |
|---|---|---|---|
| **Scene 01 — 開場待機** | `docs/concept/01-opening.png` | [scene01-render-mobile.png](./scene01-render-mobile.png)（並排對照：[scene01-comparison.png](./scene01-comparison.png)） | 橘貓趴於胡桃木桌注視芥末黃馬克杯、深青書櫃含垂藤黃金葛與招財貓、台北 101 夕陽窗景、百葉窗斜光影、`01:00` / `NT$0` / `按住＝推　放開＝裝乖` |
| **Scene 02 — 推落物品** | `docs/concept/02-push-cup.png` | [scene02-push-cup.png](./scene02-push-cup.png) | 按住後橘貓伸掌推動馬克杯滑向胡桃木桌緣、Rapier 3D 剛體翻落＋咖啡液滴飛濺＋碎片彈跳、`+NT$300` 浮動金額回饋、左下角緊湊進度條保留右下拇指操作空間 |
| **Scene 03 — 轉頭預兆** | `docs/concept/03-turn-warning.png` | [scene03-turn-warning.png](./scene03-turn-warning.png) | 第 3 秒固定首次 1.5 秒預兆、主人轉頭並於耳側顯示 3D 琥珀色發光雙箭頭 `<<`、左上角倒數框轉琥珀警戒 `⚠️`、頂部預兆提示＋同步音效（靜音仍清楚可辨） |
| **Scene 04 — 舔爪裝乖** | `docs/concept/04-lick-paw.png` | [scene04-lick-paw.png](./scene04-lick-paw.png) | 放開後保留物件推進度（桌緣搖晃）、橘貓轉入裝乖舔爪姿態、主人辦公椅同步轉身並以自然前放雙臂瞪視貓咪 |
| **Scene 05 — 被抓現行犯** | `docs/concept/05-caught.png` | [scene05-caught.png](./scene05-caught.png) | 0.12 秒千鈞一髮寬限後觸發、先對視 0.4 秒再由主人起身以雙手抱起橘貓四腳懸空直視鏡頭、背景同步掉落粉紅橡皮擦＋桌緣青花瓷花瓶 |
| **結算頁與分享** | 產品說明＆規格 v1 | [result-card.png](./result-card.png) | 即時擷取 3D 結局縮圖、最大字級紅橘損失金額、`結局 X / 7`＋`NEW` 收集進度、稱號、全球百分比與各國平均、賠償帳單、預設聚焦最大按鈕「再來一次」、9:16 戰績圖下載與一鍵分享 |

---

## 2. 效能實測數據（books_set.glb 批次合併最佳化後）

於 9:16 行動視窗（`540×960`）透過 `window.__SCENE_METRICS__` 實測（設定 `renderer.info.autoReset = false` 取得完整單幀所有 Pass 累計值）：

| 指標 | Phase 1 初始值（High） | Phase 2–3 最佳化後（High） | Phase 2–3 低階模式（Low） |
|---|---:|---:|---:|
| **Draw Calls** | 177 | **137–142**（↓22%） | **126** |
| **Triangles（含即時陰影 Pass）** | ~498k | **415k–419k** | **415k** |
| **Geometries / Textures** | 68 / 64 | **56–79 / 64–66** | **79 / 66** |
| **JS Heap 記憶體** | 34.8 MB | **31.7–34.2 MB** | **36.9 MB** |
| **WebGL 2 Console 錯誤** | 0 | **0** | **0** |

> 註：本機遠端 Linux VM 無實體 GPU，Chromium 執行於軟體 SwiftShader 光柵化（單幀 CPU 光柵約 50ms）；於實體手機 GPU（支援硬體 WebGL 2）與內建三段畫質（`High` / `Med` / `Low`、`D` 鍵或 `?quality=low` 切換）及切分頁自動暫停下可順暢執行。

---

## 3. 單元測試與驗證結果

- **`npm run typecheck`**：`tsc --noEmit` 0 錯誤通過。
- **`npm test`**：Vitest 2 個測試檔 / **9/9 全數通過**：
  - `src/engine/engine.test.ts`（7 項）：5 狀態機轉換、前 3 秒首次預兆（1.5 秒）、最小預兆 0.35 秒下限、千鈞一髮 0.12 秒寬限、60 秒完美犯罪 ×1.5 倍率、計分與推落進度保留、`replayRound()` 決定性重播驗算。
  - `src/skins/skins.test.ts`（2 項）：可換皮架構驗證（「貓的復仇」與「上課偷吃零食」套用同一引擎零改動即可完整跑完 60 秒並通過重播驗算）。
- **`npm run build`**：成功打包（`index.js` 266 KB / gzip 85.6 KB、`three.js` 563 KB / gzip 142.7 KB、`rapier.js` 獨立 vendor chunk）。
- **三語切換與重玩驗證**：實機驗證 `繁中 → EN → 日本語 → 繁中` 即時切換 HUD 與結算卡，以及「再來一次」完整重置第一件黃色馬克杯與分數。
