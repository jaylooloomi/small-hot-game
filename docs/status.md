# 進度匯總（產品經理維護）

最後更新：2026-12-25

## 喵的破壞王（第一款）

| 階段 | 負責 | 狀態 | 成果 |
|---|---|---|---|
| 做 / 不做、範圍、停損 | 產品經理 | ✅ 完成 | [product-brief.md](product-brief.md) |
| 玩法規格 v1 | 遊戲企劃 | ✅ 完成 | [game-spec-cat.md](game-spec-cat.md) |
| 第一關線框（選定 A 中軸近景） | 設計師 | ✅ 完成，在分支 level-one-mobile-wireframes 待合併 | [線框圖](https://github.com/jaylooloomi/small-hot-game/blob/level-one-mobile-wireframes/docs/design/paw-v1.png)・[HTML](https://github.com/jaylooloomi/small-hot-game/blob/level-one-mobile-wireframes/docs/design/paw-v1.html)・[說明](https://github.com/jaylooloomi/small-hot-game/blob/level-one-mobile-wireframes/docs/design/README.md) |
| 視覺方向：Three.js 寫實（五張概念圖） | 設計師 | ✅ 主人已指定 | [product-brief.md 第 8 節](product-brief.md) |
| 高擬真設計稿 / 原型 | 設計師 | 🔄 進行中 | — |
| 開發 | 專案經理 | ⏳ 未開始 | — |
| 驗收 | 驗收人員 | ⏳ | — |

## 已定的決定
- 被抓直接結束但分數保留；撐滿 60 秒「完美犯罪」損失 ×1.5；0.12 秒「千鈞一髮」寬限。（遊戲企劃）
- 第一週不放廣告，第二週起只在結果頁與重玩之間放 AdSense。（產品經理）
- 排名只用真實資料（2026-12-26 主人決定，取代先前估算排名）：全體滿 1,000 局才顯示真實百分比，單一國家滿 20 局才顯示該國平均；未達門檻時結果頁、分享圖、分享文案只顯示個人最佳。後端另記匿名統計（總局數、每人平均局數、分享次數）供停損判斷。
- **雙版本比對（2026-12-26 主人指示）**：目前 `main`（純 Three.js 體積順毛貓＋2-Bone IK 嚕貓＋時段／房間切換＋GitHub Pages）與 `compare/realistic-glb-rapier3d`（PR #3，CC0 骨骼 GLB＋Rapier 3D 物理＋五大概念場景實機驗證）並存於各自分支，**後續 Agent 須依 [AGENTS.md](../AGENTS.md) 與 [docs/branch-comparison.md](branch-comparison.md) 實機比對評優後，再決定整合或最終上線版本**。

## 上課偷吃（第二款）
- ⏳ 喵的破壞王上線 14 天過停損門檻後才開工。
