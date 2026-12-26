# 2am 直播小遊戲 VTuber Playbox — 原創即時互動網頁小遊戲盒

> 🎮 **遊戲大廳首頁（GitHub Pages）**：https://jaylooloomi.github.io/vtuber-playbox/
> - 🚇 **搶上捷運（Taipei MRT Rush）**：https://jaylooloomi.github.io/vtuber-playbox/games/mrt-dash/
> - 🐾 **喵的破壞王（Paw-ty Crasher）**：https://jaylooloomi.github.io/vtuber-playbox/games/pawty-crasher/
> - 🐍 **SERPENT//APEX 雙人／人機 3D 搶分貪食蛇**：https://jaylooloomi.github.io/vtuber-playbox/serpent-apex/
> - 🍪 **上課偷吃零食（Snack Sneak）**：https://jaylooloomi.github.io/vtuber-playbox/games/snack-sneak/
> - 🫧 **啵啵快手機（Pop Rush）**：https://jaylooloomi.github.io/vtuber-playbox/games/bubble-rush/
> - 🪙 **貓貓存錢屋（Kitty Coin Bank）**：https://jaylooloomi.github.io/vtuber-playbox/games/cat-bank/
> - 🪵 **疊環大師（Ring Stack Master）**：https://jaylooloomi.github.io/vtuber-playbox/games/ring-sort/
> - 🌀 **陀螺擂台（Last Top Spinning）3D 陀螺對戰**：https://jaylooloomi.github.io/vtuber-playbox/games/spin-arena/
> - 🚛 **垃圾車等等我（Wait Up, Trash Truck!）**：https://jaylooloomi.github.io/vtuber-playbox/games/stair-drop/
> - 🧰 **2am VTuber 直播配件庫**：https://github.com/jaylooloomi/vtuber-kit
> - 🪵 **木軌彈珠沙盒（Marble Loop）**：https://jaylooloomi.github.io/vtuber-playbox/games/marble-loop/

採用 **Vite 多頁（MPA）獨立打包架構** 的免費網頁小遊戲大廳（首頁零 Three.js 秒開，各遊戲擁有獨立 URL、獨立 OG 分享圖與自由技術棧，可隨時擴充全新玩法作品）：

- **喵的破壞王／貓的復仇（Paw-ty Crasher）**：你是貓，趁主人背對時把桌上東西通通推下去！（主打 3D 寫實旗艦作 — 整合 3D 地板破碎特寫 PiP、懶載入 Rapier 3D 物理、54 骨女主人與 2-Bone IK 三種嚕貓懲罰）
- **上課偷吃零食（Snack Sneak）**：老師轉身寫黑板時偷吃零食，咬太大聲會被抓！（系列第二作 — 附即時咀嚼噪音條）
- **木軌彈珠沙盒（Marble Loop）**：永遠跑不停的胡桃木彈珠機，每圈都有些微亂數（純 Three.js、程式建模、實心木料著色器）。網址參數：`?clean=1` 隱藏介面（直播背景用）、`?balls=1–14`、`?random=0–100`、`?seed=數字` 重現同一場

詳細做法見 [docs/product-brief.md](docs/product-brief.md) 與 [docs/game-spec-cat.md](docs/game-spec-cat.md)。

## 視覺與技術特色（喵的破壞王）

- **純 Three.js（WebGL2）寫實 3D 書房場景（2 種房間 × 3 種時段即時切換）**：對齊台北 101 夕陽百葉窗書房概念圖（[docs/concept/](docs/concept/01-opening.png)），支援 **男主書房／女生房間** × **白天／傍晚／晚上** 共 6 種即時光影與佈景切換，整合 Poly Haven 真實 HDRI（`pine_attic_1k.hdr`）、胡桃木／淺橡木 PBR 貼圖、30 片 `InstancedMesh` 木質百葉窗、體積丁達爾光束、柔焦微塵、窗邊紗簾、暖金閃爍串燈與雙分割螢幕書房佈景。
- **GPU 關節蒙皮順毛橘白貓 ＋ 雙主角（24 骨男主 × 54 骨五指女主人）**：採用 CC0 短毛家貓（`cat_shorthair_opt.glb`）搭配三段關節推物動作與 GLSL 體積順毛；切換至「🌸 女生房間」自動按需懶載入 Grab3D CC0 54 骨五指女主人（`owner_woman.glb`），支援 3D 耳側發光琥珀 `<<` 預兆箭頭與 2-Bone IK 三種瘋狂嚕貓懲罰（揉麻糬臉／高速搓毛／抱起吸貓肚＋掙扎反效果互動）。
- **懶載入 Rapier 3D 剛體 ＋ 右下角即時 3D「地板破碎特寫（Floor Crash-Cam PiP）」**：物件推落瞬間於右下角以單 WebGL Context Scissor 實時呈現落地碎裂，依材質呈現咖啡漬＋斷裂杯柄、筆電蛛網裂屏＋電火花＋飛散按鍵、盆栽泥土與公仔金光衝擊波，且**地板殘骸會整局持續累積**。
- **高效能批次合併 ＋ 三段畫質切換（`HD / MD / LD`）**：靜態 GLB 依材質自動合併、常春藤批次實例化，將單幀 Draw Calls 壓至 `111–130`，並內建 `?debug=1` 即時效能監控。
- **深色霧面毛玻璃極簡 HUD ＋ 拍立得戰績分享卡**：不遮擋前景桌面與貓掌互動，支援繁中／英／日三語、客製 SVG 結局徽章與 9:16 現場拍立得戰績圖下載分享。

## 快速啟動與試玩

```bash
npm install
npm run dev      # 啟動本機開發伺服器（手機與桌機瀏覽器皆可玩）
npm test         # 執行引擎狀態機、計分、換皮與 Worker 單元測試
npm run build    # TypeScript 檢查並打包至 dist/
```

- **遊戲大廳首頁**：打開 `/`（約 18 KB gzip，秒開不載入 Three.js）
- **試玩第一款**：打開 `/games/pawty-crasher/`（亦向下相容 `/?skin=cat` 自動導向）
- **試玩第二款**：打開 `/games/snack-sneak/`（亦向下相容 `/?skin=snack` 自動導向）
- **試玩貓貓存錢屋**：打開 `/games/cat-bank/`（預設無限自動循環，另有 60 秒貪心挑戰，後續規劃見 [docs/cat-bank-roadmap.md](docs/cat-bank-roadmap.md)；`?clean=1` 隱藏介面給 OBS 用、`?seed=數字` 重現同一串演出；每次進場隨機換房子，可用 `?house=cottage|castle|mushroom|cat`、`?color=lime|pink|sky|grape|tangerine|cherry|mint|midnight` 固定）
- **試玩疊環大師**：打開 `/games/ring-sort/`（直播待機背景：`?auto=1&ui=0&speed=2`，自動無限過關、隱藏介面）
- **試玩垃圾車等等我**：打開 `/games/stair-drop/`，可單人玩或同畫面雙人對戰（無人值守展示加 `?demo=1`；[規格與實測](docs/game-spec-stair-drop.md)）
- **試玩雙人貪食蛇**：打開 `/serpent-apex/`（按空白鍵開始；[操作說明](games/serpent-apex/README.md)）
- **試玩陀螺擂台**：打開 `/games/spin-arena/`（單人、同機雙人；`?demo=1` 為無人值守展示；[規格](docs/game-spec-spin-arena.md)）

## 程式與資產結構

```text
index.html                     # 2am 直播小遊戲 VTuber Playbox 多遊戲大廳入口（零 Three.js 秒開）
games/
  mrt-dash/index.html          # 搶上捷運獨立入口（3D 台北捷運早八躲人＋揍人）
  bubble-rush/index.html       # 啵啵快手機獨立入口（3D 快手泡泡機，無限隨機關卡）
  cat-bank/index.html          # 貓貓存錢屋獨立入口（投幣、貓掌拖走、卡幣伸手推）
  pawty-crasher/index.html     # #01 喵的破壞王獨立入口
  snack-sneak/index.html       # #02 上課偷吃零食獨立入口
  ring-sort/index.html         # 疊環大師獨立入口（3D 木環分色解謎，無限隨機關卡＋AI 自動播放）
  stair-drop/index.html        # 垃圾車等等我獨立入口（程式在 src/stair-drop/）
  serpent-apex/                # 雙人／1P vs AI 3D 貪食蛇原始碼（獨立專案，JavaScript + Three.js）
public/
  portal/                      # 遊戲大廳封面圖（實機 3D 縮圖與向量封面）
  serpent-apex/index.html      # 雙人 3D 貪食蛇打包後單一檔案
  assets/
    hdri/                      # Poly Haven CC0 室內暖色 HDRI 環境光（pine_attic_1k.hdr）
    models/                    # Meshopt GLB 角色（含 owner_woman.glb）／家具與 Poly Haven 1K GLTF 道具
    textures/                  # Poly Haven 1K 胡桃木 PBR 貼圖（diff / nor_gl / rough）
src/
  portal/                      # 多遊戲大廳 UI 與 gamesCatalog.ts 作品目錄
  cat-bank/                    # 貓貓存錢屋：choreography.ts 亂數編舞、simulation.ts 循環導演、scene3d.ts 場景
  ring-sort/                   # 疊環大師（puzzle.ts 求解器保證有解、rings.ts 漆面木環、pile.ts Rapier 環堆）
  engine/                      # 共用「躲視線引擎」（五態狀態機、3 秒線性難度內插、計分、重播驗算）
  i18n/                        # 集中多語系檔（繁體中文 / English / 日本語）
  skins/
    cat/                       # 第一款「喵的破壞王」（含 floorShatterSystem.ts 地板破碎 PiP 與 2-Bone IK）
    snack/                     # 第二款「上課偷吃零食」（教室場景、老師、零食與咀嚼噪音條）
  marble-loop/                 # 木軌彈珠沙盒（layout 機構幾何、simulation 物理、scene3d 畫面）
  ui/                          # 程式化音效、9:16 分享戰績圖、排名驗證介面
worker/                        # Cloudflare Workers + D1 分數重播驗算與 Origin 檢查 API
```

## 啵啵快手機（Pop Rush）

3-4-3 十顆泡泡的 3D 快手機，亮哪顆按哪顆，沒有最後一關。原始碼在 `src/bubble-rush/`，機身、道具、桌布與音效全部由程式產生，沒有外部素材。

- **模式**：開始挑戰（三顆心）、紓壓模式（不計時）、自動播放（機器自己一直玩，適合直播掛台）。
- **每關亂數**：手工底圖 → 鏡射 → 突變 0–2 顆；玩法共七種，相鄰兩關玩法與燈型必不相同。每 3 關翻面換機（7 種造型 × 18 組配色，其中一半是彩虹／橫排／雙色的多色泡泡機），LED、角度、桌上雜物也會變。
- **每次進場換房子**：台灣老厝、京都和室、糖果屋、森林木屋、太空艙、海邊小屋、公主城堡、南瓜鬼屋，各 3 種配色 × 日／夕／夜。房子、機型、機色保證都跟上次進場不同；遊戲中每 9 關開門搬家一次。
- **操作**：點擊／多指觸控，或鍵盤 `W E R`／`A S D F`／`Z X C`；`P` 暫停、`M` 靜音。
- **除錯參數**：`?seed=5` 固定亂數、`?q=0..2` 鎖定畫質、`?debug=1` 顯示狀態。

## 部署到 Cloudflare

完整部署步驟（Cloudflare Pages 或 Workers 靜態資產 + D1 排行榜）見 [docs/deploy-cloudflare.md](docs/deploy-cloudflare.md)。

## 題材研究與規格文件

- [docs/product-brief.md](docs/product-brief.md)：產品說明、技術棧、停損條件與 5 張寫實概念參考圖。
- [docs/game-spec-cat.md](docs/game-spec-cat.md)：喵的破壞王玩法規格 v1。
- [docs/assets.md](docs/assets.md)：3D 模型、PBR 貼圖與 HDRI 素材授權清單（100% CC0 / 原創）。
- [docs/design/README.md](docs/design/README.md)：第一關手機直式線框設計與 Phase 1 寫實視覺驗證報告。
- [docs/roadmap.md](docs/roadmap.md)：後續開發清單（進行中、已排入、等待條件）。
- [docs/status.md](docs/status.md)：專案進度匯總。
- [docs/ideas.md](docs/ideas.md)：30 個題材總表與篩選五關（3 秒鉤子、全球共同經驗、一指操作、可截圖比較數字、失敗也好笑）。
- [docs/shortlist.md](docs/shortlist.md)：挑選清單（第 1 款貓的復仇、第 2 款上課偷吃零食），含候補與暫緩。
- [docs/reference-zangeki-tofu.md](docs/reference-zangeki-tofu.md)：參考作《斬撃豆腐》的玩法、爆紅原因、技術棧與宣傳方式。
