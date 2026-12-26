# AGENTS.md — 專案開發規範與必讀事項

## 已定版本：採用 A 版（主人於 2026-12-26 決定）

- **開發與上線基準為 A 版**：`main` 分支（純 Three.js UE5 風格寫實 3D 場景、GPU 蒙皮體積順毛橘貓、2-Bone IK 嚕貓懲罰、白天／傍晚／晚上時段與女生房間切換、GitHub Pages 自動發布流程 `.github/workflows/deploy-pages.yml`）。
- 後續開發一律從**最新 `origin/main`** 開功能分支，以 PR 合併回 `main`。
- **B 版分支保留、不要刪除、不要動**：`compare/realistic-glb-rapier3d`（提交 `479321c`）與 `feat/realistic-phase1-scene01`（PR #3 已關閉）。它們只作參考；若要借用 B 版的素材或機制（例如 Rapier 3D 物理、骨骼 GLB），需另開分支逐項移植並走 PR。
- **不再要求開發前先做 A／B 實機比對**。先前「雙版本比對」的前置任務已取消；歷史比較紀錄見 [docs/branch-comparison.md](docs/branch-comparison.md)。

---

## 一般專案原則

- 全程以**繁體中文**與主人溝通。
- 視覺與玩法規範以 `docs/concept/01–05`、`docs/product-brief.md`、`docs/game-spec-cat.md` 為準。
- 所有素材須為合法授權（詳見 `docs/assets.md`），未經主人批准不得購買付費素材。
- 禁止將個人 email、API 金鑰或 token 寫入程式碼。
- 排名只用真實資料：全體滿 1,000 局才顯示百分比，單一國家滿 20 局才顯示國家平均，未達門檻只顯示個人最佳（見 [docs/status.md](docs/status.md)）。
- 統計只使用匿名隨機 ID，不收 email、帳號或 IP 綁定資料。
