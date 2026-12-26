# Cloudflare 部署說明（Pages / Workers 靜態資產 + D1 排行榜）

本專案參考《斬撃豆腐》架構，前端為純靜態打包產物（`dist/`），排行榜 API（`worker/index.ts`）與前端共用 `src/engine/` 的確定性重播驗算，並可部署在同一網域下避免跨網域設定。

---

## 方式 A：Cloudflare Pages（最快上線純前端）

適合第一階段（先上線驗證遊玩與留存）。純前端沒有後端資料，所以**不會顯示百分比與國家平均**，結果頁只顯示個人最佳。

1. 在專案根目錄確認打包成功：
   ```bash
   npm install
   npm run build
   ```
   產出物在 `dist/`。
2. 到 Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**，選擇此 repo。
3. 建置設定：
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. 點擊 **Save and Deploy**，約 1 分鐘即可取得 `*.pages.dev` 網址（手機與桌機皆免下載即玩）。

---

## 方式 B：Cloudflare Workers 靜態資產 + D1 排行榜（同網域 `/api/score`）

適合第二階段啟用伺服器端重播驗算與全球／國家統計（`worker/wrangler.toml` 已內建設定範本）：

1. 安裝並登入 Wrangler CLI：
   ```bash
   npx wrangler login
   ```
2. 建立 D1 資料庫並套用資料表結構：
   ```bash
   npx wrangler d1 create dont-look-back-db
   ```
   將回傳的 `database_id` 填入 `worker/wrangler.toml` 的 `[[d1_databases]]` 區塊（取消註解並設定 `binding = "DB"`），接著初始化資料表：
   ```bash
   npx wrangler d1 execute dont-look-back-db --remote --file=./worker/schema.sql
   ```
   - **既有資料庫（已套用舊版 schema）**：只需執行一次遷移，新增 `runs.anon_id` 與 `events` 表：
     ```bash
     npx wrangler d1 execute dont-look-back-db --remote --file=./worker/migrations/0002_anon_stats.sql
     ```
3. 設定允許的 `Origin` 白名單（防跨站濫用 API）：
   在 `worker/wrangler.toml` 的 `[vars]` 或 Cloudflare Dashboard 環境變數設定：
   ```toml
   ALLOWED_ORIGINS = "https://your-domain.example.com"
   ```
4. 打包前端並連同 Worker 一起部署。**注意：`VITE_RANKING_API` 為空時前端不會呼叫任何 API（不送分數、不送統計）**，因此正式部署必須設定為同網域網址：
   ```bash
   VITE_RANKING_API=https://your-domain.example.com npm run build
   npx wrangler deploy --config worker/wrangler.toml
   ```
5. 部署後檢查（不需要玩家資料）：
   - `GET /api/health` 回傳 `{"ok":true,...}`。
   - `GET /api/stats` 回傳總局數、玩家數、每人平均局數與分享次數（初始為 0）。

### 本機驗證（不需要 Cloudflare）

```bash
npx vite-node scripts/local-ranking-server.ts          # http://localhost:8787，資料存 .local-d1/ranking.sqlite
VITE_RANKING_API=http://localhost:8787 npm run build   # 另一終端機建置前端
```

### 上線前待辦（需主人決定／提供）

- 正式網域：`index.html`、`games/*/index.html` 的 `og:url`／`og:image`／`canonical` 目前指向 GitHub Pages（`https://jaylooloomi.github.io/small-hot-game/`）；改用 Cloudflare 網域時需同步修改。
- `ALLOWED_ORIGINS` 設為正式網域。
- D1 資料庫建立與遷移（見上方）。

---

## 防作弊與資料隱私提醒

- **不信任前端分數**：`POST /api/score` 只接收 `{ skinId, seed, inputs }`，伺服器呼叫與前端完全相同的 `replayRound()` 重播 10ms 固定步長模擬並算出權威分數。
- **Origin 檢查**：設定 `ALLOWED_ORIGINS` 後，非白名單來源的請求會回傳 `403 origin_not_allowed`。
- **匿名統計**：`POST /api/event` 只接受 `name`（白名單）、隨機 `anonId`（需符合 `[A-Za-z0-9-]{16,64}`，email 樣式會被拒絕）與 `skinId`；`runs.anon_id` 同樣只存隨機 ID。不記錄 IP、帳號或 User-Agent。
- **零機密硬編碼**：請勿將個人 email、API token 或私密金鑰寫入程式碼或提交至 Git；正式環境設定請透過 Cloudflare Dashboard Secrets／環境變數管理。
