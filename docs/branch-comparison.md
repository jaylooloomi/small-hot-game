# 雙版本比較紀錄（`main` vs `compare/realistic-glb-rapier3d`）

> **結論（2026-12-26，主人決定）：採用 A 版（`main`）為開發與上線基準。** B 版分支保留作參考，不刪除、不合併。前置的「先實機比對兩版再決定」要求已取消，本文件僅留作歷史紀錄。

---

## 1. 兩版本核心差異總覽

| 比較項目 | 版本 A：`main`（基準提交 `be5ea66`，採用） | 版本 B：`compare/realistic-glb-rapier3d`（`479321c` / PR #3，已關閉、保留參考） |
|---|---|---|
| **角色與場景技術** | 純 Three.js UE5 風格寫實 3D 場景＋GPU 蒙皮體積順毛橘貓＋Poly Haven GLTF 道具 | 100% CC0 Meshopt 壓縮骨骼 GLB（55 骨骼橘貓 `cat_orange.glb`＋24 骨骼主人 `owner_olive.glb`＋書櫃／椅／桌燈／植栽／相機／精裝書） |
| **角色動畫系統** | 2-Bone IK 精準嚕貓雙手鎖定＋三段關節寫實推物動作 | `AnimationMixer`＋向量瞄準雙臂（`aimBoneInRootSpace`）＋五大概念場景 |
| **掉落物理引擎** | Three.js 程式化物理動畫 | Rapier 3D（`@dimforge/rapier3d-compat`）即時剛體碰撞、咖啡飛濺與落地碎裂 |
| **場景主題／特色功能** | 白天／傍晚／晚上光影切換＋女生房間風格切換＋嚕貓懲罰系統 | 對標 `docs/concept/01–05` 台北夕陽工作室、7 種結局收集、實機 3D 截圖嵌入分享戰績卡 |
| **部署與 CI** | 內建 `.github/workflows/deploy-pages.yml`（GitHub Pages 自動部署） | 支援 `VITE_BASE_PATH` 子路徑載入與 Cloudflare Pages / Workers + D1 文件 |

## 2. 採用 A 版的理由（摘要）

- A 版已是目前線上 GitHub Pages 的版本，並已完成「融合 CP1–CP4」（3D 琥珀預兆、WebGL 批次效能減半、地板破碎 PiP、54 骨女主人與多遊戲大廳）後的 `origin/main`。
- B 版的 Rapier 3D 物理與骨骼 GLB 仍是可移植的參考，不需要整包取代 A 版。

## 3. B 版分支的處理

- `compare/realistic-glb-rapier3d` 與 `feat/realistic-phase1-scene01` 保留，不刪除、不合併、不 force push。
- 需要借用 B 版功能時，從最新 `origin/main` 另開分支逐項移植，並走 PR 審查。
