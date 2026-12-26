# Cloudflare 部署說明（Pages / Workers 靜態資產 + D1 排行榜）

本專案參考《斬撃豆腐》架構，前端為純靜態打包產物（`dist/`），排行榜 API（`worker/index.ts`）與前端共用 `src/engine/` 的確定性重播驗算，並可部署在同一網域下避免跨網域設定。

---

## 方式 A：Cloudflare Pages（最快上線純前端）

適合第一階段（先上線驗證遊玩與留存，排名使用前端內建校正分布）：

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
   將回傳的 `database_id` 填入 `worker/wrangler.toml` 的 `[[d1_databases]]` 區塊，接著初始化資料表：
   ```bash
   npx wrangler d1 execute dont-look-back-db --remote --file=./worker/schema.sql
   ```
3. 設定允許的 `Origin` 白名單（防跨站濫用 API）：
   在 `worker/wrangler.toml` 的 `[vars]` 或 Cloudflare Dashboard 環境變數設定：
   ```toml
   ALLOWED_ORIGINS = "https://your-domain.example.com"
   ```
4. 打包前端並連同 Worker 一起部署：
   ```bash
   VITE_RANKING_API="" npm run build
   npx wrangler deploy --config worker/wrangler.toml
   ```
   > 若希望前端直接呼叫同網域 `/api/score`，請在建置時設定 `VITE_RANKING_API=https://your-domain.example.com`（或同網域根路徑）。

---

## 防作弊與資料隱私提醒

- **不信任前端分數**：`POST /api/score` 只接收 `{ skinId, seed, inputs }`，伺服器呼叫與前端完全相同的 `replayRound()` 重播 10ms 固定步長模擬並算出權威分數。
- **Origin 檢查**：設定 `ALLOWED_ORIGINS` 後，非白名單來源的請求會回傳 `403 origin_not_allowed`。
- **零機密硬編碼**：請勿將個人 email、API token 或私密金鑰寫入程式碼或提交至 Git；正式環境設定請透過 Cloudflare Dashboard Secrets／環境變數管理。
