# 雙版本實機比對指南（`main` vs `compare/realistic-glb-rapier3d`）

> 主人指示：先將寫實骨骼 GLB＋Rapier 3D 完整版保留於獨立分支 `compare/realistic-glb-rapier3d`，並要求**後續 Agent 必須先實機比對兩個版本、評比哪一個較好（或如何取長補短融合）**，待主人確認後再整合至 `main`。

---

## 1. 兩版本核心差異總覽

| 比較項目 | 版本 A：`main`（`be5ea66`） | 版本 B：`compare/realistic-glb-rapier3d`（`479321c` / PR #3） |
|---|---|---|
| **角色與場景技術** | 純 Three.js UE5 風格寫實 3D 場景＋GPU 蒙皮體積順毛橘貓＋Poly Haven GLTF 道具 | 100% CC0 Meshopt 壓縮骨骼 GLB（55 骨骼橘貓 `cat_orange.glb`＋24 骨骼主人 `owner_olive.glb`＋書櫃／椅／桌燈／植栽／相機／精裝書） |
| **角色動畫系統** | 2-Bone IK 精準嚕貓雙手鎖定＋三段關節寫實推物動作 | `AnimationMixer`＋向量瞄準雙臂（`aimBoneInRootSpace`）＋五大概念場景（含 Scene 03 3D 耳側琥珀 `<<`、Scene 05 抱起四腳懸空＋掉落橡皮擦） |
| **掉落物理引擎** | Three.js 程式化物理動畫 | **Rapier 3D（`@dimforge/rapier3d-compat`）** 即時剛體碰撞、翻落、咖啡液滴飛濺與落地碎裂 |
| **場景主題／特色功能** | 白天／傍晚／晚上光影切換＋女生房間 3D 風格切換＋瘋狂嚕貓懲罰系統 | 嚴格對標 `docs/concept/01–05` 台北夕陽工作室、11 種 PBR 物件（含統一藍白梅花青花瓷花瓶）、7 種結局收集、實機 3D 截圖嵌入 9:16 分享戰績卡 |
| **部署與 CI** | 內建 `.github/workflows/deploy-pages.yml`（GitHub Pages 自動部署） | 支援 `VITE_BASE_PATH` 子路徑載入＋Cloudflare Pages / Workers + D1 反作弊重播驗算文件 |
| **實機驗證紀錄** | — | `compare/realistic-glb-rapier3d` 內附 `docs/design/scenes-verification.md` 與 `scenes-01-to-05-overview.png`（Draw Calls High 137–142 / Low 126、9/9 單元測試通過） |

---

## 2. 給後續 Agent 的比對操作步驟

### Step 1：檢視並實機執行兩個版本

```bash
# 測試版本 A（main）
git checkout main
npm ci && npm test && npm run dev -- --port 5173

# 測試版本 B（compare/realistic-glb-rapier3d）
git checkout compare/realistic-glb-rapier3d
npm ci && npm test && npm run dev -- --port 5174
```

### Step 2：必測比對清單（以 9:16 手機直式 `540×960` 為主）

1. **概念圖還原度（權重 25%）**：逐張對照 `docs/concept/01-opening.png`–`05-caught.png`，評估橘貓外型、主人背影與正面、桌面／書櫃／百葉窗光影與情緒氛圍。
2. **操作手感與遊戲樂趣（權重 25%）**：實際遊玩 2–3 局，比對按住推物、放開裝乖、千鈞一髮寬限、被抓笑點（抱起四腳懸空 vs 2-Bone IK 瘋狂嚕貓）與重玩節奏。
3. **動畫與物理品質（權重 20%）**：檢視手臂／貓掌有無穿模、物件滑落與翻倒碰撞重量感、咖啡飛濺與碎裂回饋。
4. **手機效能與首屏載入（權重 15%）**：記錄兩個版本的總下載體積（含 GLB / WASM）、Draw Calls、Triangles、JS Heap 與行動裝置流暢度。
5. **特色功能與維護性（權重 15%）**：評估時段／房間切換、GitHub Pages 自動發布、多語系、分享卡、換皮引擎（`src/engine/`）清晰度。

### Step 3：向主人回報建議

請產出**並列截圖＋客觀評分表**，並提出明確方案供主人選擇：
- **方案 1**：以 `main` 為主體，吸收 `compare/realistic-glb-rapier3d` 的優點（例如 Rapier 3D 物理、實機 3D 結算截圖分享卡、Scene 03 耳側 `<<` 光效）。
- **方案 2**：以 `compare/realistic-glb-rapier3d` 為主體，吸收 `main` 的優點（例如 GitHub Pages 自動部署、白天／傍晚／晚上與女生房間風格切換、2-Bone IK 嚕貓彩蛋）。
- **方案 3**：直接選定單一勝出版本並清理舊分支。
