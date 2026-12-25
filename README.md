# 別回頭！Don't Look Back

趁對方不注意偷偷做壞事的網頁一分鐘小遊戲系列，共用同一套「躲視線引擎」。

- **喵的破壞王／貓的復仇（Paw-ty Crasher）**：你是貓，趁主人轉頭把桌上東西推下去。（第一款 — **可玩版本完成**）
- **上課偷吃（Snack Sneak）**：老師轉身寫黑板時偷吃零食，咬太大聲會被抓。（第二款 — 附換皮佔位驗證）

詳細做法見 [docs/product-brief.md](docs/product-brief.md) 與 [docs/game-spec-cat.md](docs/game-spec-cat.md)。

## 快速啟動與試玩

```bash
npm install
npm run dev      # 啟動本機開發伺服器（手機與桌機瀏覽器皆可玩）
npm test         # 執行引擎狀態機、計分、換皮與 Worker 單元測試
npm run build    # TypeScript 檢查並打包至 dist/
```

- **試玩第一款（預設）**：打開本機網址 `/` 或 `/?skin=cat`
- **驗證換皮引擎（第二款佔位）**：打開 `/?skin=snack` 或在開始畫面點擊底部「切換試玩：上課偷吃」按鈕（不改一行引擎程式碼即可切換場景、角色、物件與噪音條）

## 程式分層結構

```text
src/
  engine/        # 共用「躲視線引擎」（五態狀態機、3 秒線性難度內插、計分、噪音觸發條介面、重播驗算）
  i18n/          # 集中多語系檔（繁體中文 / English / 日本語）
  skins/
    cat/         # 第一款「貓的復仇／喵的破壞王」（tuning.ts 參數檔、11 種 3D 物件、場景）
    snack/       # 第二款「上課偷吃零食」換皮佔位驗證（教室場景、老師、零食與咀嚼噪音條）
  ui/            # 程式化音效、9:16 分享戰績圖、排名驗證介面
worker/          # Cloudflare Workers + D1 分數重播驗算與 Origin 檢查 API
```

## 部署到 Cloudflare

完整部署步驟（Cloudflare Pages 或 Workers 靜態資產 + D1 排行榜）見 [docs/deploy-cloudflare.md](docs/deploy-cloudflare.md)。

## 題材研究與規格文件

- [docs/game-spec-cat.md](docs/game-spec-cat.md)：喵的破壞王玩法規格 v1。
- [docs/ideas.md](docs/ideas.md)：30 個題材總表與篩選五關（3 秒鉤子、全球共同經驗、一指操作、可截圖比較數字、失敗也好笑）。
- [docs/shortlist.md](docs/shortlist.md)：主人挑選清單（第 1 款貓的復仇、第 2 款上課偷吃零食），含候補與暫緩。
- [docs/reference-zangeki-tofu.md](docs/reference-zangeki-tofu.md)：參考作《斬撃豆腐》的玩法、爆紅原因、技術棧與宣傳方式。
