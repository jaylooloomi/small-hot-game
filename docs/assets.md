# 素材來源、授權清單與寫實升級評估（`docs/assets.md`）

> 本文件記錄《喵的破壞王（Paw-ty Crasher）》完整版（Phase 1–3）實際使用的所有 3D 模型、PBR 貼圖、HDRI 與物理引擎來源與授權，並提供免費／付費寫實角色升級選項比較。所有已採用素材均為合法授權（**CC0 1.0 Public Domain**、**Apache-2.0 / MIT** 或本專案原創程式化素材），未經主人批准不進行任何付費採購。

---

## 1. 實際採用素材與開源套件清單（100% 免費合法授權）

| 檔案路徑 / 套件 | 用途 | 原始來源 | 授權條款 | 壓縮後大小 / 面數 | 修改說明 |
|---|---|---|---|---|---|
| `public/assets/models/cat_orange.glb` | 前景主角橘貓（55 根骨骼、5 組動畫） | [Grab3D — Maine Coon Cat (Rigged)](https://grab3d.com/models/animals/maine-coon-cat/) | **CC0 1.0**（可商用、免署名） | 2,666 KB / 53,887 tris | 減面（300k→53.8k）、Meshopt 壓縮、1K WebP、色域校準暖橘白虎斑 |
| `public/assets/models/owner_olive.glb` | 背景工作主人（24 根骨骼） | [Grab3D — Man in T-Shirt (Rigged)](https://grab3d.com/models/characters/man-in-t-shirt/) | **CC0 1.0**（可商用、免署名） | 600 KB / 27,000 tris | 減面（300k→27k）、Meshopt 壓縮、1K WebP、橄欖綠 T-shirt＋黑髮＋臉部膚色柔化 |
| `public/assets/models/office_chair_dark.glb` | 主人黑色辦公椅（可隨 Scene 04 旋轉） | [Grab3D — Office Chair](https://grab3d.com/models/furniture/office-chair/) | **CC0 1.0**（可商用、免署名） | 179 KB / 10,838 tris | Meshopt 壓縮、512px WebP、深炭黑校準 |
| `public/assets/models/bookshelf_teal.glb` | 右側深青色書櫃（含植栽） | [Grab3D — Bookshelf](https://grab3d.com/models/furniture/bookshelf/) | **CC0 1.0**（可商用、免署名） | 420 KB / 13,533 tris | Meshopt 壓縮、512px WebP、深青綠校準（保留綠葉） |
| `public/assets/models/houseplant_opt.glb` | 左側窗邊盆栽組 | [Grab3D — Houseplant Set](https://grab3d.com/models/furniture/houseplant-set/) | **CC0 1.0**（可商用、免署名） | 226 KB / 10,986 tris | Meshopt 壓縮、512px WebP |
| `public/assets/models/eraser_pink.glb` | 桌面粉紅橡皮擦（裝飾＋第 1 項可推物件＋Scene 05 掉落彩蛋） | [Grab3D — Erasers](https://grab3d.com/models/props/eraser/) | **CC0 1.0**（可商用、免署名） | 24 KB / 1,432 tris | Meshopt 壓縮、256px WebP、柔和粉紅校準 |
| `public/assets/models/desk_lamp.glb` | 左側建築師折疊桌燈 | [Poly Haven — `desk_lamp_arm_01`](https://polyhaven.com/a/desk_lamp_arm_01) | **CC0 1.0**（可商用、免署名） | 297 KB / 15,665 tris | 打包單一 Meshopt GLB、512px WebP |
| `public/assets/models/vintage_camera.glb` | 書櫃復古底片單眼相機 | [Poly Haven — `Camera_01`](https://polyhaven.com/a/Camera_01) | **CC0 1.0**（可商用、免署名） | 441 KB / 13,491 tris | 打包單一 Meshopt GLB、512px WebP |
| `public/assets/models/books_set.glb` | 書櫃精裝書組 | [Poly Haven — `book_encyclopedia_set_01`](https://polyhaven.com/a/book_encyclopedia_set_01) | **CC0 1.0**（可商用、免署名） | **181 KB / 6,435 tris** | Phase 2 合併批次（42 primitives→2 primitives，40.1k→6.4k tris），大幅降低 Draw Calls |
| `public/assets/textures/walnut/*.jpg` | 胡桃木桌面 PBR（Diffuse / Normal / Rough） | [Poly Haven — `black_walnut_veneer_01`](https://polyhaven.com/a/black_walnut_veneer_01) | **CC0 1.0**（可商用、免署名） | 1,680 KB (1K × 3) | 原檔 1K JPG 直接載入 |
| `public/assets/hdri/pine_attic_1k.hdr` | 暖色室內 HDRI 環境光（IBL） | [Poly Haven — `pine_attic`](https://polyhaven.com/a/pine_attic) | **CC0 1.0**（可商用、免署名） | 1,606 KB (1K HDR) | 透過 `PMREMGenerator` 預濾環境貼圖 |
| `src/scene/realisticItems.ts`、`mugFactory.ts`、`proceduralMaps.ts` | 11 種寫實 PBR 物件（含統一藍白梅花青花瓷花瓶、芥末黃釉面馬克杯、筆電、限定公仔等）、台北 101 夕陽窗景、程式碼雙螢幕、黃金葛垂藤與招財貓 | 本專案原創程式化 PBR 建置 | 專案自有 | — | 嚴格不使用概念圖當背景 |
| `@dimforge/rapier3d-compat` | 即時 3D 剛體物理引擎（推落翻轉、桌面邊緣碰撞、落地彈跳碎裂與咖啡飛濺） | [Dimforge Rapier 3D](https://rapier.rs/) | **Apache-2.0** | WASM 獨立 chunk | 於 `vite.config.ts` 拆分為獨立快取 vendor chunk |

> 資產自動化壓縮與校準腳本位於 `scripts/optimize-assets.mjs`（使用 `@gltf-transform` + `meshoptimizer` + `sharp`）。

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
