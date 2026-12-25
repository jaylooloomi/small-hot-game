# 第一階段：Scene 01 寫實視覺驗證報告

> 驗證分支：`feat/realistic-phase1-scene01`  
> 視覺基準：`docs/concept/01-opening.png`（A 中軸近景、9:16 手機直式構圖）  
> 技術棧：Three.js + TypeScript + Vite + WebGL 2 + Meshopt GLB + PBR + HDRI (`pine_attic_1k.hdr`) + ACES Filmic + UnrealBloomPass

---

## 1. 概念圖 vs 實機 WebGL2 渲染對照

左圖為概念參考 `docs/concept/01-opening.png`，右圖為本分支真實瀏覽器即時渲染截圖 `docs/design/scene01-render-mobile.png`（540×960 9:16 直式）：

![Scene 01 並排對照](scene01-comparison.png)

- 獨立實機渲染原圖：[docs/design/scene01-render-mobile.png](scene01-render-mobile.png)
- 互動驗證：本階段已支援按住螢幕／滑鼠左鍵／空白鍵即時驅動橘貓前掌伸出與黃色馬克杯微推互動，按 `D` 或網址加 `?debug=1` 可展開即時效能監控與 `High / Med / Low` 畫質分級切換。

---

## 2. 實機效能與資源量測

量測環境：Chromium Headless WebGL 2（540×960 9:16、遠端無實體 GPU Linux VM 以軟體 SwiftShader 光柵化；實機手機 GPU 幀率將遠高於軟體光柵化）。

| 指標 | High（Bloom 開啟、2048px 陰影） | Low（無 Bloom、DPR 1） | 說明與優化目標 |
|---|---:|---:|---|
| **Draw Calls**（含陰影與後處理） | **194** | **180** | 已將 30 片百葉窗批次為 1 個 `InstancedMesh` 並關閉遠景小道具投射陰影（由初始 346 降至 194） |
| **Triangles**（全幀渲染） | **507,840** | **507,826** | 含雙 Pass（陰影＋主場景），單 Pass 主場景約 250k tris |
| **Geometries / Textures** | **87 / 64** | **87 / 64** | 所有模型均經 `@gltf-transform` WebP + Meshopt 壓縮 |
| **JS Heap Memory** | **23.7–28.4 MB** | **26.2 MB** | 遠低於手機瀏覽器安全門檻 |
| **GLB 資產總傳輸量** | **5.65 MB**（9 個 GLB 合計） | 同左 | 較原始未壓縮檔（~45 MB）壓縮約 **87%** |
| **軟體光柵化每幀耗時** | 28.7 ms（SwiftShader） | 53.8 ms（SwiftShader） | 無實體 GPU 環境之參考值，需於實體 iPhone / Android 真機量測 30–60 FPS |
| **主控台錯誤** | **0** | **0** | 零 WebGL / 資源載入錯誤 |

---

## 3. 與 `01-opening.png` 的視覺差距分析與改善方案

| 面向 | 目前實機呈現 | 與概念圖的差距 | 第二階段改善方案 |
|---|---|---|---|
| **橘貓品種與白掌構圖** | 真實 55 骨橘白虎斑貓（含毛髮高光、深青項圈、微動呼吸與耳部擺動） | 目前採用的 CC0 模型為長毛緬因貓（耳尖毛長、胸毛蓬鬆遮住前雙白掌），與概念圖中的短毛家貓圓耳、清晰雙白掌趴桌造型略有差異 | 方案 A（免費）：以 CC0 短毛虎斑貓基底在 Blender 重綁骨骼＋加入閉眼／舔爪／驚恐 Blendshapes；方案 B（付費，待主人批准）：購入遊戲用短毛橘貓骨骼模型（見 `docs/assets.md`） |
| **主人正面臉部與髮型** | 背面橄欖綠 T-shirt、深黑短髮、自然雙臂坐姿與黑色辦公椅還原度高 | 現有 CC0 人偶正面為歐美蓄鬍臉型（Scene 01 背面不可見，但 Scene 04/05 轉頭時會穿幫），後腦勺髮絲也偏貼短 | 以 **MakeHuman / MPFB 2（CC0）** 客製清秀東亞男性、凌亂黑短髮、無鬍鬚皮膚與懷疑／生氣臉部 Blendshapes |
| **前景桌緣與窗外台北 101** | 百葉窗夕陽條紋陰影、台北 101 掛畫、雙分割螢幕與深青書櫃月球燈已到位 | 前景胡桃木桌右側掉落邊緣與窗外台北 101 剪影可再拉高對比度，書櫃上方還缺垂墜黃金葛藤蔓與小白招財貓擺飾 | 微縮前景桌寬度 4 cm 並略偏 5° 讓木桌斜緣完整入鏡；窗外天空亮度微調並加掛垂墜黃金葛 GLB 與招財貓擺飾 |
| **行動端 Draw Calls 與面數** | 194 Draw Calls / ~250k 主場景面數 | `books_set.glb`（40k tris / 約 30 子網格）與背景靜態物件仍佔用較多 Draw Calls | 合併靜態書櫃與書籍為單一烘焙網格（降至 < 5k tris）、烘焙房間靜態光影貼圖，將全場景壓至 **< 75 Draw Calls、主場景 < 130k tris** 以確保中階手機穩跑 30–60 FPS |

---

## 4. 下一步等待確認

本報告與分支 `feat/realistic-phase1-scene01` 對應**第一階段：寫實視覺驗證**。待主人檢視並確認：
1. 目前 Scene 01 整體構圖、光影氛圍與技術路線是否核可？
2. 進入第二階段（Scene 02–05）前，橘貓與主人模型要採 **免費方案（CC0 短毛貓重綁 + MakeHuman 東亞男）** 還是 **批准採購付費商用寫實模型**？
