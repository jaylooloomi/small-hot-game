# 別回頭！Don't Look Back — 喵的破壞王（寫實 3D 版 Phase 1）

本分支（`feat/realistic-phase1-scene01`）為**第一階段：Scene 01 寫實視覺驗證**，以 [docs/concept/01-opening.png](docs/concept/01-opening.png) 為最高視覺基準，使用真實即時 WebGL 2 3D 場景、合法 CC0 Meshopt 壓縮骨骼 GLB 模型、PBR 物理材質、HDRI 環境光、ACES Filmic 色調映射與 Bloom 後處理建置。

## 快速啟動與建置

```bash
npm install
npm run dev       # 啟動本機開發伺服器（建議使用 9:16 手機直式或開發者工具行動裝置模式檢視）
npm run typecheck # TypeScript 嚴格型別檢查
npm run build     # 正式打包至 dist/
```

### 檢視模式與快捷鍵

- **按住螢幕 / 滑鼠左鍵 / 空白鍵**：即時預覽橘貓伸掌靠近並輕推黃色馬克杯的骨骼動畫反應。
- **按 `D` 鍵或於網址列加上 `?debug=1`**：開啟即時效能監控面板（FPS、Draw Calls、Triangles、Geometries/Textures、JS Heap）並即時切換 `High / Med / Low` 畫質分級。
- **重新壓縮與校準 3D 資產**：`npm run optimize-assets`（執行 `scripts/optimize-assets.mjs`）。

## 視覺驗證與授權文件

- [docs/design/phase1-visual-verification.md](docs/design/phase1-visual-verification.md)：第一階段並排渲染對照、實機效能數據、與概念圖視覺差距分析與第二階段改善方案。
- [docs/design/scene01-comparison.png](docs/design/scene01-comparison.png)：`01-opening.png` 與實機即時渲染並排對照圖。
- [docs/assets.md](docs/assets.md)：所有採用之 CC0 模型／貼圖／HDRI 授權清單，以及免費與付費寫實角色升級評估。
- [docs/product-brief.md](docs/product-brief.md) / [docs/game-spec-cat.md](docs/game-spec-cat.md)：產品說明與玩法規格 v1。
