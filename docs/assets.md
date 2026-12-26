# 素材來源、授權清單與寫實升級評估（`docs/assets.md`）

> 本文件記錄《喵的破壞王（Paw-ty Crasher）》第一階段（Scene 01 寫實視覺驗證）實際使用的所有 3D 模型、PBR 貼圖與 HDRI 來源與授權，並提供免費／付費寫實角色升級選項比較。所有已採用素材均為合法授權（**CC0 1.0 Public Domain** 或本專案原創程式化素材），未經主人批准不進行任何付費採購。

---

## 1. 第一階段實際採用素材清單（100% CC0 / 原創）

| 檔案路徑 | 用途 | 原始來源 | 授權條款 | 壓縮後大小 / 面數 | 修改說明 |
|---|---|---|---|---|---|
| `public/assets/models/cat_orange.glb` | 前景主角橘貓（55 根骨骼、5 組動畫） | [Grab3D — Maine Coon Cat (Rigged)](https://grab3d.com/models/animals/maine-coon-cat/) | **CC0 1.0**（可商用、免署名） | 2,853 KB / 64,230 tris | 減面（300k→64k）、Meshopt 壓縮、1K WebP、色域校準為暖橘白虎斑 |
| `public/assets/models/owner_olive.glb` | 背景工作主人（24 根骨骼） | [Grab3D — Man in T-Shirt (Rigged)](https://grab3d.com/models/characters/man-in-t-shirt/) | **CC0 1.0**（可商用、免署名） | 608 KB / 27,000 tris | 減面（300k→27k）、Meshopt 壓縮、1K WebP、上衣校準橄欖綠＋深黑髮 |
| `public/assets/models/owner_woman.glb` | 女生房間專屬女主人（54 根骨骼含五指） | [Grab3D — Casual Woman (Rigged)](https://grab3d.com/models/characters/woman/) | **CC0 1.0**（可商用、免署名） | 2,175 KB / 67,727 tris | 減面（242k→68k 保留臉部柔順度）、Meshopt 壓縮、保留 2K 質感與完整五指骨架，於女生房間按需懶載入 |
| `public/assets/models/office_chair_dark.glb` | 主人黑色辦公椅 | [Grab3D — Office Chair](https://grab3d.com/models/furniture/office-chair/) | **CC0 1.0**（可商用、免署名） | 179 KB / 10,838 tris | Meshopt 壓縮、512px WebP、色調校準為深炭黑 |
| `public/assets/models/bookshelf_teal.glb` | 右側深青色書櫃（含植栽） | [Grab3D — Bookshelf](https://grab3d.com/models/furniture/bookshelf/) | **CC0 1.0**（可商用、免署名） | 420 KB / 13,533 tris | Meshopt 壓縮、512px WebP、木作色調校準深青綠（保留綠葉原色） |
| `public/assets/models/houseplant_opt.glb` | 左側窗邊盆栽組 | [Grab3D — Houseplant Set](https://grab3d.com/models/furniture/houseplant-set/) | **CC0 1.0**（可商用、免署名） | 226 KB / 10,986 tris | Meshopt 壓縮、512px WebP |
| `public/assets/models/eraser_pink.glb` | 前景桌面粉紅橡皮擦 | [Grab3D — Erasers](https://grab3d.com/models/props/eraser/) | **CC0 1.0**（可商用、免署名） | 24 KB / 1,432 tris | Meshopt 壓縮、256px WebP、校準柔和粉紅色 |
| `public/assets/models/desk_lamp.glb` | 左側建築師折疊桌燈 | [Poly Haven — `desk_lamp_arm_01`](https://polyhaven.com/a/desk_lamp_arm_01) | **CC0 1.0**（可商用、免署名） | 297 KB / 15,665 tris | 打包為單一 Meshopt GLB、512px WebP |
| `public/assets/models/vintage_camera.glb` | 書櫃復古底片單眼相機 | [Poly Haven — `Camera_01`](https://polyhaven.com/a/Camera_01) | **CC0 1.0**（可商用、免署名） | 441 KB / 13,491 tris | 打包為單一 Meshopt GLB、512px WebP |
| `public/assets/models/books_set.glb` | 書櫃精裝書組 | [Poly Haven — `book_encyclopedia_set_01`](https://polyhaven.com/a/book_encyclopedia_set_01) | **CC0 1.0**（可商用、免署名） | 602 KB / 40,166 tris | 打包為單一 Meshopt GLB、512px WebP |
| `public/assets/textures/walnut/*.jpg` | 胡桃木桌面 PBR（Diffuse / Normal / Rough） | [Poly Haven — `black_walnut_veneer_01`](https://polyhaven.com/a/black_walnut_veneer_01) | **CC0 1.0**（可商用、免署名） | 1,680 KB (1K × 3) | 原檔 1K JPG 直接載入 |
| `public/assets/hdri/pine_attic_1k.hdr` | 暖色室內 HDRI 環境光（IBL） | [Poly Haven — `pine_attic`](https://polyhaven.com/a/pine_attic) | **CC0 1.0**（可商用、免署名） | 1,606 KB (1K HDR) | 透過 `PMREMGenerator` 預濾為環境貼圖 |
| `src/scene/mugFactory.ts`、`proceduralMaps.ts` | 芥末黃釉面馬克杯、窗外台北 101 夕陽天際線、雙分割電腦螢幕貼圖 | 本專案原創程式化建置 | 專案自有 | — | 嚴格不使用概念圖當背景 |

> 《貓貓存錢屋》未新增任何外部素材：貓頭與前掌取自 `cat_shorthair_opt.glb`、人手取自 `owner_woman.glb`（執行時切出並重新綁骨），房子、硬幣與音效皆為程式生成。

> 資產自動化壓縮與校準腳本位於 `scripts/optimize-assets.mjs`（使用 `@gltf-transform` + `meshoptimizer` + `sharp`）。

> 《陀螺擂台》（`src/spin-arena/`）沒有外部素材：模型、貼圖、環境反射與音效全由程式即時生成；大廳封面 `public/portal/thumb-spin.jpg` 為遊戲實機畫面。介面字體沿用 Google Fonts 的 Noto Sans TC／Noto Serif TC（SIL OFL 1.1）。

---

## 2. 寫實主角升級選項調查（免費 vs 付費比較）

為在第二階段（Scene 02–05，含近距離舔爪與主人轉頭正面表情）將視覺品質推至最接近五張概念圖，以下列出合法可用的免費與付費升級選項供主人評估（**未經批准不採購**）：

### A. 寫實短毛橘白虎斑貓（含完整骨骼＋臉部表情＋白掌特寫）

| 方案 | 來源 / 範例 | 預估費用 | 授權條款 | 品質與優缺點分析 |
|---|---|---|---|---|
| **免費方案 1（目前採用）** | [Grab3D Maine Coon Cat Rigged](https://grab3d.com/models/animals/maine-coon-cat/) | 免費 | CC0 1.0 | 已有 55 根骨骼與 5 組動畫、毛髮細節真實；但品種偏長毛緬因貓（耳尖毛與蓬鬆胸毛），趴姿時較遮擋雙前白掌，且缺少閉眼／吐舌 Blendshapes。 |
| **免費方案 2（Blender 精修）** | [Grab3D Tabby Cat](https://grab3d.com/models/animals/cat/) + Blender 自製 Rigify 骨骼與 Blendshapes | 免費 | CC0 1.0 | 外觀為正宗短毛家貓（白胸白掌、圓耳），最貼近 `01-opening.png`；但原始檔無骨骼，需在 Blender 補做骨架綁定、橘色紋理重繪與眨眼／舔爪／驚恐表情 Blendshapes。 |
| **付費方案 1（高 CP 值商用）** | [CGTrader — Realistic Rigged Orange Tabby Cat (PBR/GLB)](https://www.cgtrader.com/rigged-3d-models/cat) | 約 US\$18–\$45 | Royalty-Free 商用授權 | 專為即時引擎最佳化（15k–35k tris）、含 Hair Cards 短毛輪廓、標準骨架與多組基礎動作；導入後需於 Blender 調整成 9:16 特寫表情與推杯／舔爪動畫。 |
| **付費方案 2（影視／頂級遊戲級）** | [TurboSquid — Cat Orange Tabby Rigged Animated](https://www.turbosquid.com/3d-models/cat-orange-tabby-rigged-animated-3d-model-2114385) | 約 US\$60–\$140 | TurboSquid 3D Model License（商用） | 解剖比例、琥珀眼球折射、毛髮卡片與表情控制最接近 `01`–`05` 概念圖；但原始多為 Blender/Maya 格式，需轉換烘焙貼圖並以 Meshopt 減面才能順跑手機 WebGL2。 |

### B. 寫實成年東亞男性（含正面懷疑／生氣表情與抱貓骨架）

| 方案 | 來源 / 範例 | 預估費用 | 授權條款 | 品質與優缺點分析 |
|---|---|---|---|---|
| **免費方案 1（目前採用）** | [Grab3D Man in T-Shirt Rigged](https://grab3d.com/models/characters/man-in-t-shirt/) | 免費 | CC0 1.0 | Scene 01 背面工作姿態與橄欖綠 T-shirt 還原度極高；但原始臉部貼圖為歐美蓄鬍男性，進入 Scene 04/05 正面轉頭與抱貓時與概念圖（清秀東亞男性）有落差。 |
| **免費方案 2（強烈推薦無預算升級）** | [MakeHuman / MPFB 2](https://static.makehumancommunity.org/mpfb.html)（CC0 系統資產包） | 免費 | **CC0 1.0**（匯出 GLB 可商用免署名） | 可精準捏塑東亞成年男性臉型、凌亂黑短髮、橄欖綠 T-shirt、乾淨無鬍鬚皮膚，且內建 52 表情骨架／Blendshapes（皺眉懷疑、生氣、眨眼）與 Mixamo 相容骨架，最適合 Scene 04/05！ |
| **付費方案（快速商用）** | CGTrader / Fab 寫實亞洲男性（含 ARKit 表情 Blendshapes） | 約 US\$25–\$65 | Royalty-Free / Fab Standard | 開箱即用、皮膚毛孔 PBR 與皺眉表情最自然；需核對單檔權限允許 WebGL 前端分發（不可轉售原始檔）。 |

---

## 《垃圾車等等我》（`src/stair-drop/`）

沒有使用任何外部模型、貼圖或音檔。

| 項目 | 來源 | 授權 |
|---|---|---|
| 主角、平台、背景、垃圾車、招牌與所有材質 | 本專案以 Three.js 基本形狀與 Canvas 程式生成 | 專案自有 |
| 音效 | 本專案以 Web Audio 即時合成 | 專案自有 |
| 配樂旋律 | 貝多芬《給愛麗絲》WoO 59，編排與節奏為本專案自製 | 旋律為公版 |
| 封面 `public/portal/thumb-stair-drop.jpg` | 遊戲實機畫面（放大運鏡）加遊戲內標題字 | 專案自有 |
| 網頁字型 Noto Sans TC、Zen Maru Gothic | Google Fonts（與《搶上捷運》相同） | SIL OFL 1.1 |

### 陀螺擂台配樂與環境聲

public/spin-audio/ 的六段音訊由 OpenAI Sound 依原創文字描述生成，經 FFmpeg 響度處理與淡入淡出後轉成 128 kbps MP3。合計約 2.1 MB。金屬碰撞等音效仍由 Web Audio 合成。

五位 AI 評審分別抽聽 4 至 5 秒，A 至 E 按一般對戰適配度評分，F 單獨按環境音評分。每項滿分 10 分，未經真人盲測。

| 檔名與用途 | 解說 | 打擊感 | 耐聽 | 手機頻段 | 觀眾 | 平均 |
|---|---:|---:|---:|---:|---:|---:|
| A 夜市暖場（標題與選角） |7|6|6|7|6.5|6.5|
| B 蓄勢（發射） |8|7|8|6|5|6.8|
| C 旋風交鋒（一般對戰） |9|9|9|9|9|9|
| D 最後一轉（決勝局與延長賽） |8|8|7|8|8.5|7.9|
| E 散場小調（結算） |5|4|6|6.5|4|5.1|
| F 場邊人群（常駐環境音） |7|7|7|8|6|7|

F 的增益設為主曲的 18%，避免人聲干擾解說。Chromium 除錯模式切換五種場景，驗證六檔解碼、靜音、暫停與恢復。
