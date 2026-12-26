# A 版真實數據／統計／開場修正 驗收證據（2026-12-26）

| 檔案 | 內容 |
|---|---|
| `01-cat-start-before.png` | 修正前貓版開始畫面（540×960）：開場控制區遮住桌面下半與貓掌。 |
| `02-cat-start-after.png` | 修正後貓版開始畫面（540×960，puppeteer 截圖）：貓掌、杯子、桌緣可見；上課偷吃入口不顯示。 |
| `05-cat-start-390x844.png` | 修正後 390×844 直式視窗，控制區不超出畫面。 |
| `03-result-personal-best.png` | 真實遊玩一局（上課偷吃 snack，本機排行榜）結果頁：未達 1,000 局，只顯示「🏆 個人最佳」，無百分比、無各國平均。 |
| `04-result-offline-fallback.png` | 統計／排行榜端點關閉時的結果頁：遊戲正常結束，仍只顯示個人最佳，分享文案與下載戰績圖照常。 |
| `e2e-online.json` | 線上流程紀錄：入口→開始畫面→一局→結果→分享（copy／card）→`?skin=snack`；含 `/api/score` 回應（`percentile:null`、`countryAverages:{}`）與無頁面錯誤。 |
| `e2e-offline.json` | 端點關閉（ERR_CONNECTION_REFUSED）流程紀錄：無 pageerror，只有預期的資源載入失敗訊息。 |
| `../../../public/og/og-image.png` | 1200×630 社群分享圖（OG）。 |

注意：貓版一局在本機 headless（軟體 GL）只有約 0.7–1 FPS，無法在時限內自然結束，因此完整一局改在上課偷吃（snack，約 17–58 FPS）驗證；結果頁、排名、分享、統計為共用程式碼。貓版實機 FPS 與溫升仍需實機驗證。
