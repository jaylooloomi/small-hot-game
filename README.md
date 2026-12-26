# 別回頭！Don't Look Back

> 🎮 **線上直接試玩（GitHub Pages）**：https://jaylooloomi.github.io/small-hot-game/

趁對方不注意偷偷做壞事的網頁一分鐘小遊戲系列，共用同一套「躲視線引擎」。

- **喵的破壞王／貓的復仇（Paw-ty Crasher）**：你是貓，趁主人背對時把桌上東西推下去。（第一款 — **Three.js 寫實 3D 可玩版本完成**）
- **上課偷吃（Snack Sneak）**：老師轉身寫黑板時偷吃零食，咬太大聲會被抓。（第二款 — 附換皮佔位驗證）

詳細做法見 [docs/product-brief.md](docs/product-brief.md) 與 [docs/game-spec-cat.md](docs/game-spec-cat.md)。

## 視覺與技術特色（喵的破壞王）

- **純 Three.js（WebGL2）寫實 3D 書房場景（2 種房間 × 3 種時段即時切換）**：對齊台北 101 夕陽百葉窗書房概念圖（[docs/concept/](docs/concept/01-opening.png)），支援 **男主書房／女生房間** × **白天／傍晚／晚上** 共 6 種即時光影與佈景切換，整合 Poly Haven 真實 HDRI（`pine_attic_1k.hdr`）、胡桃木／淺橡木 PBR 貼圖、30 片 `InstancedMesh` 木質百葉窗、體積丁達爾光束、漂浮微塵、窗邊紗簾、暖金閃爍串燈與雙分割螢幕書房佈景。
- **GPU 關節蒙皮 ＋ 體積順毛橘白貓 ＋ 3D 瘋狂嚕貓懲罰**：採用減面最佳化之 CC0 短毛家貓 3D 掃描模型（`cat_shorthair_opt.glb`），搭配自訂 GLSL 體積順毛殼層、同步變形陰影與 GPU 關節變形；被抓時觸發純 Three.js 3D 瘋狂嚕貓懲罰（雙手狂揉麻糬臉／高速搓毛搓到炸／抱起來猛吸貓肚），含即時飛機耳、麻糬臉擠壓、3D 愛心／爆青筋／貓毛特效與掙扎反效果彩蛋。
- **24 骨實作男主人與 11 件寫實 3D 道具**：整合 Meshopt GLB 與 Poly Haven 1K GLTF 掃描物件（青花瓷花瓶、陶盆多肉、筆電、粉紅橡皮擦）及芥末黃釉面馬克杯（推落時噴濺 3D 咖啡液滴）等 11 件公尺級 PBR 道具。
- **自適應後製與流暢度保護**：高階顯卡啟用 HDR `HalfFloat` `UnrealBloomPass` ＋ ACES Filmic ＋ 電影雙色調分級／色散／微顆粒後製；低頻寬顯卡或行動端自動切換直出硬體抗鋸齒 ACES 渲染並動態偵測 FPS，兼顧畫質與操作流暢度。
- **深色霧面毛玻璃極簡 HUD**：不遮擋前景桌面與貓掌互動，支援繁中／英／日三語與 9:16 戰績圖下載分享。

## 快速啟動與試玩

```bash
npm install
npm run dev      # 啟動本機開發伺服器（手機與桌機瀏覽器皆可玩）
npm test         # 執行引擎狀態機、計分、換皮與 Worker 單元測試
npm run build    # TypeScript 檢查並打包至 dist/
```

- **試玩第一款（預設）**：打開本機網址 `/` 或 `/?skin=cat`（按住滑鼠左鍵／空白鍵／螢幕伸爪偷推，主人出現預兆時放開裝乖）
- **驗證換皮引擎（第二款佔位）**：打開 `/?skin=snack` 或在開始畫面點擊底部「切換試玩：上課偷吃」按鈕（不改一行引擎程式碼即可切換場景、角色、物件與噪音條）

## 程式與資產結構

```text
public/assets/
  hdri/          # Poly Haven CC0 室內暖色 HDRI 環境光（pine_attic_1k.hdr）
  models/        # Meshopt GLB 角色／家具與 Poly Haven 1K GLTF 掃描道具模型
  textures/      # Poly Haven 1K 胡桃木 PBR 貼圖（diff / nor_gl / rough）
src/
  engine/        # 共用「躲視線引擎」（五態狀態機、3 秒線性難度內插、計分、噪音觸發條介面、重播驗算）
  i18n/          # 集中多語系檔（繁體中文 / English / 日本語）
  skins/
    cat/         # 第一款「喵的破壞王」
      scene.ts           # Three.js 台北 101 夕陽書房／女生房間場景、物理掉落與咖啡噴濺特效
      roomThemes.ts      # 2 種房間風格（男主書房／女生房間）× 3 種時段（白天／傍晚／晚上）光影配置
      catController.ts   # GPU 蒙皮伸爪／舔爪動作與體積順毛 GLSL 著色器
      ownerController.ts # 24 骨男主人工作、預兆（伸懶腰／打噴嚏／金色預警弧線）與回頭動畫
      itemModels.ts      # 11 件寫實 3D PBR／GLTF 桌上道具工廠
      ue5PostProcess.ts  # HDR Bloom + ACES Filmic + 電影調色後製管線
      proceduralMaps.ts  # 台北 101 夕陽天際線、雙分割螢幕、月球燈與灰泥貼圖
      assetLoader.ts     # Meshopt GLB / GLTF / HDRI 載入與尺寸正規化
      tuning.ts          # 單一難度與物件數值設定檔
    snack/       # 第二款「上課偷吃零食」換皮佔位驗證（教室場景、老師、零食與咀嚼噪音條）
  ui/            # 程式化音效、9:16 分享戰績圖、排名驗證介面
worker/          # Cloudflare Workers + D1 分數重播驗算與 Origin 檢查 API
```

## 部署到 Cloudflare

完整部署步驟（Cloudflare Pages 或 Workers 靜態資產 + D1 排行榜）見 [docs/deploy-cloudflare.md](docs/deploy-cloudflare.md)。

## 題材研究與規格文件

- [docs/product-brief.md](docs/product-brief.md)：產品說明、技術棧、停損條件與 5 張寫實概念參考圖。
- [docs/game-spec-cat.md](docs/game-spec-cat.md)：喵的破壞王玩法規格 v1。
- [docs/assets.md](docs/assets.md)：3D 模型、PBR 貼圖與 HDRI 素材授權清單（100% CC0 / 原創）。
- [docs/design/README.md](docs/design/README.md)：第一關手機直式線框設計與 Phase 1 寫實視覺驗證報告。
- [docs/status.md](docs/status.md)：專案進度匯總。
- [docs/ideas.md](docs/ideas.md)：30 個題材總表與篩選五關（3 秒鉤子、全球共同經驗、一指操作、可截圖比較數字、失敗也好笑）。
- [docs/shortlist.md](docs/shortlist.md)：挑選清單（第 1 款貓的復仇、第 2 款上課偷吃零食），含候補與暫緩。
- [docs/reference-zangeki-tofu.md](docs/reference-zangeki-tofu.md)：參考作《斬撃豆腐》的玩法、爆紅原因、技術棧與宣傳方式。
