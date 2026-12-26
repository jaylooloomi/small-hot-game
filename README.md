# 喵的破壞王（Paw-ty Crasher）— 別回頭！系列 #01

> **Photorealistic Real-Time 3D 行動優先網頁小遊戲** — 扮演一隻調皮橘貓，在主人背對工作時把桌上貴重物品通通推下去；主人準備轉頭的瞬間迅速放開裝乖，撐滿 60 秒達成完美犯罪！

![Scenes 01-05 & Result Card Real WebGL 2 Showcase](docs/design/scenes-01-to-05-overview.png)

## 遊戲特色

- **真實即時 WebGL 2 3D 寫實場景**：採用 100% 合法 CC0 Meshopt 壓縮骨骼 GLB 模型（55 骨骼橘貓、24 骨骼主人、台北午後工作室、百葉窗斜光影、台北 101 夕陽窗景、深青書櫃與黃金葛）、Poly Haven 1K PBR 胡桃木貼圖與 HDRI 環境光、ACES Filmic 色調映射與 Bloom 後處理。
- **Rapier 3D 剛體物理引擎（`@dimforge/rapier3d-compat`）**：物品滑過胡桃木桌緣後由真實物理剛體翻轉墜落、落地彈跳碎裂，馬克杯推落更觸發咖啡液滴飛濺特效。
- **完整還原五大關鍵場景（Scene 01–05）**：開場待機、伸掌推杯、轉頭預兆（3D 耳側琥珀發光 `<<`＋警戒倒數）、放開裝乖、被抓現行犯（0.4 秒對視後主人雙手抱起四腳懸空的震驚橘貓＋背景掉落橡皮擦）。
- **可換皮「躲視線引擎（`src/engine/`）」**：完整實作 `WORK → TELL → TURNING → LOOK → RETURN` 五狀態機、0.12 秒千鈞一髮寬限（含 0.3 秒慢動作）、第 3 秒固定首次預兆（1.5 秒）、20 秒後假動作／假轉頭、40 秒後連續轉頭、決定性 PRNG 與 `replayRound()` 伺服器端反作弊重播驗算；第二款「上課偷吃零食（`src/skins/snack/tuning.ts`）」不改引擎程式即可直接執行。
- **11 種寫實 PBR 物件與 7 種收集結局**：固定黃色馬克杯開場，最高可推落 NT\$45,000 筆電與 NT\$68,000 限定公仔（每局上限各一次、附稀有光環與音效），並支援 6 種失敗結局＋「完美犯罪（總額 ×1.5）」結局收集進度、9:16 戰績圖片產生器（嵌入實機 3D 結局截圖）、一鍵分享與繁中／英文／日文三語即時切換。
- **行動裝置最佳化**：9:16 直式構圖優先、三段畫質切換（`High / Med / Low`）、切離分頁自動暫停、Web Audio API 即時合成音效與靜音視覺無障礙支援。

---

## 快速啟動、測試與建置

```bash
npm install
npm run dev        # 啟動 Vite 本機開發伺服器（建議使用手機直式 9:16 檢視）
npm test           # 執行 Vitest 單元測試（狀態機、計分、重播驗算、雙換皮驗證）
npm run typecheck  # TypeScript 嚴格型別檢查
npm run build      # 建置正式版至 dist/（自動拆分 three 與 rapier chunk）
```

### 操作方式與除錯快捷鍵

- **手機**：按住螢幕任意位置＝推，放開＝裝乖。
- **桌機**：按住滑鼠左鍵或 `Space`（空白鍵）／`W`／`↑`＝推，放開＝裝乖。
- **效能監控面板**：按 `D` 鍵或於網址列加上 `?debug=1`（亦支援 `?quality=high|medium|low`）。
- **重新最佳化 3D 資產**：`npm run optimize-assets`（執行 `scripts/optimize-assets.mjs`）。

---

## 專案架構

```text
src/
├── engine/                 # 遊戲無關的決定性「躲視線引擎」（可跨遊戲共用）
│   ├── watcher.ts          # WORK → TELL → TURNING → LOOK → RETURN 狀態機
│   ├── simulation.ts       # 60 秒主迴圈、物品推進、千鈞一髮、replayRound() 驗算
│   ├── prng.ts             # Mulberry32 決定性亂數
│   └── engine.test.ts      # 引擎單元測試（7 項）
├── skins/
│   ├── cat/tuning.ts       # 喵的破壞王全部玩法參數、11 種物件與 6 種失敗結局
│   ├── snack/tuning.ts     # 第二款「上課偷吃零食」換皮參數驗證範例
│   └── skins.test.ts       # 跨換皮零改動引擎測試（2 項）
├── scene/
│   ├── RealisticCatStudio.ts  # WebGL 2 寫實台北工作室、光影、運鏡與效能分級
│   ├── catController.ts       # 55 骨骼橘貓 AnimationMixer＋五大場景姿態控制
│   ├── ownerController.ts     # 24 骨骼主人向量瞄準雙臂（aimBoneInRootSpace）＋轉頭／抱貓
│   ├── realisticItems.ts      # 11 種寫實 PBR 3D 物件（含統一藍白梅花瓷花瓶）
│   ├── physicsDrop.ts         # Rapier 3D 剛體推落、咖啡飛濺與落地碎裂系統
│   └── assetLoader.ts         # Meshopt GLB 與 HDRI 預濾載入器
├── ui/                     # Web Audio 音效、9:16 戰績卡產生器、排行榜與事件追蹤
└── i18n/locales.ts         # 繁中 / EN / 日本語 集中語系檔
worker/                     # Cloudflare Workers + D1 反作弊重播驗算排行榜骨架
```

---

## 相關文件

- [docs/design/scenes-verification.md](docs/design/scenes-verification.md)：五大場景＋結算頁實機 WebGL 2 截圖與效能實測報告。
- [docs/design/phase1-visual-verification.md](docs/design/phase1-visual-verification.md)：Phase 1 Scene 01 概念圖並排對照與演進紀錄。
- [docs/assets.md](docs/assets.md)：全部 CC0 模型／貼圖／HDRI 與 Rapier 3D 授權清單及升級評估。
- [docs/deploy-cloudflare.md](docs/deploy-cloudflare.md)：Cloudflare Pages / Workers＋D1 排行榜部署指南。
- [docs/product-brief.md](docs/product-brief.md) / [docs/game-spec-cat.md](docs/game-spec-cat.md)：產品說明與玩法規格 v1。
