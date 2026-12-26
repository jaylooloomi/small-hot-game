/**
 * 《貓貓存錢屋》共用尺寸（公分感比例，1 單位 ≈ 5 公分）。
 * 編舞邏輯與 3D 場景都讀這一份，確保「貓掌碰得到硬幣、硬幣真的會卡在門檻」。
 * 座標：+x 右、+y 上、+z 朝鏡頭；屋子正面牆在 z = 0。
 */
export const COIN_R = 0.27;
export const COIN_H = 0.05;
/** 底座頂面（投幣台與門檻同高） */
export const DECK_Y = 0.6;
export const DOOR_X = -1.05;
export const DOOR_W = 1.24;
export const DOOR_H = 1.62;
/** 進幣導軌內側淨寬：一枚（0.54）過得去，兩枚並排（1.08）一定卡住 */
export const SLOT_W = 0.68;
/** 導軌最前緣 */
export const SLOT_Z = 0.16;
export const BUTTON_Z = 0.82;
/** 硬幣平放在投幣台上的中心高度 */
export const COIN_DECK_Y = DECK_Y + COIN_H / 2 + 0.012;
/** 壓在按鈕上時的中心高度 */
export const COIN_BUTTON_Y = COIN_DECK_Y + 0.045;
export const PILE_CAPACITY = 26;
