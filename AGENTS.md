# AGENTS.md — 專案開發規範與必讀事項

## 重要前置任務：雙版本實機比對（主人明確要求）

本專案目前同時存在**兩條獨立且皆可完整執行的《喵的破壞王（Paw-ty Crasher）》3D 實作版本**：

1. **版本 A — `main` 分支（基準提交 `be5ea66`）**
   - 純 Three.js UE5 風格寫實 3D 場景、GPU 蒙皮體積順毛橘貓、Poly Haven 道具（花瓶／筆電／盆栽）。
   - 內建 2-Bone IK 精準嚕貓懲罰系統、三段關節推物動作、白天／傍晚／晚上時段光影與女生房間即時風格切換、GitHub Pages 自動發布流程（`.github/workflows/deploy-pages.yml`）。
2. **版本 B — `compare/realistic-glb-rapier3d` 分支（同步自 PR #3 `feat/realistic-phase1-scene01`，提交 `479321c`）**
   - 100% 免費合法 CC0 Meshopt 壓縮真實骨骼 GLB 模型（55 骨骼橘貓 `cat_orange.glb`＋24 骨骼主人 `owner_olive.glb`＋台北工作室家具）、向量瞄準雙臂（`aimBoneInRootSpace`）。
   - 整合 **Rapier 3D（`@dimforge/rapier3d-compat`）** 剛體物理推落、咖啡飛濺與落地碎裂。
   - 完整還原 `docs/concept/01-opening.png`–`05-caught.png` 五大場景、3D 耳側發光琥珀預兆箭頭 `<<`、結算頁實機 3D 截圖縮圖與 9:16 戰績分享卡、完整驗證報告（`docs/design/scenes-verification.md`）。

### 給之後所有 Agent 的強制要求

**在對《喵的破壞王》進行重大開發、覆蓋或決定最終上線版本之前，必須先執行兩版本比對：**

1. **分別在瀏覽器實機啟動並試玩 `main` 與 `compare/realistic-glb-rapier3d`**（建議以 9:16 手機直式視窗 `540×960` 測試，詳見 [docs/branch-comparison.md](docs/branch-comparison.md)）。
2. **依以下五大維度客觀評分與截圖對照**：
   - 視覺與概念圖（`docs/concept/01–05`）還原度
   - 角色骨架自然度與動畫喜劇感（推杯、轉頭預兆、裝乖舔爪、被抓抱起／嚕貓）
   - 物理回饋與操作手感（推物重量感、桌緣搖晃、掉落碰撞、千鈞一髮寬限）
   - 行動端效能與資源體積（FPS、Draw Calls、Triangles、首屏載入大小、JS Heap）
   - 功能完整度與長期擴充性（換皮引擎、三語、時段／房間主題、結局收集、GitHub Pages / Cloudflare 部署）
3. **產出明確比對結論並回報主人**：說明哪一個版本整體更佳，或建議**如何融合兩者優點**（例如保留哪一方的場景／角色／物理／特殊功能），**經主人確認後再動手整合或合併至 `main`**。
4. 在主人確認最終路線前，**請勿刪除 `compare/realistic-glb-rapier3d` 分支**。

---

## 一般專案原則

- 全程以**繁體中文**與主人溝通。
- 視覺與玩法規範以 `docs/concept/01–05`、`docs/product-brief.md`、`docs/game-spec-cat.md` 為準。
- 所有素材須為合法授權（詳見 `docs/assets.md`），未經主人批准不得購買付費素材。
- 禁止將個人 email、API 金鑰或 token 寫入程式碼。
