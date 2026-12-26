import { Difficulty } from './ai';
import { ArenaId } from './arenas';
import { EndReason } from './duel';
import { ItemId } from './items';
import { SpecialId, TopId } from './specs';

export type Locale = 'zh-TW' | 'en' | 'ja' | 'ko';
export const LOCALES: readonly Locale[] = ['zh-TW', 'en', 'ja', 'ko'];
export const LOCALE_LABEL: Record<Locale, string> = { 'zh-TW': '繁中', en: 'EN', ja: '日本語', ko: '한국어' };

export interface Copy {
  title: string; tagline: string; back: string;
  solo: string; duo: string; howTo: string;
  rules: readonly [string, string, string, string];
  pick: string; pickP: (n: number) => string; difficulty: string; arena: string; start: string; random: string;
  diff: Record<Difficulty, string>;
  arenas: Record<ArenaId, { name: string; note: string }>;
  tops: Record<TopId, { name: string; role: string; feel: string }>;
  specials: Record<SpecialId, { name: string; what: string; dodge: string }>;
  stat: { power: string; weight: string; stamina: string; speed: string };
  specialLabel: string; counterLabel: string;
  you: string; ai: string; p: (n: number) => string;
  spin: string; armor: string; dash: string;
  round: (n: number) => string; finalRound: string;
  pullKey: (k: string) => string; pullTouch: string; release: string; aimHint: string; perfect: string; ready: string;
  ends: Record<EndReason, string>;
  overtime: string; gatesOpen: string; interrupted: string; specialReady: (k: string) => string; windupTip: string;
  tips: readonly string[];
  win: string; lose: string; pWins: (name: string) => string;
  next: string; rematch: string; change: string; home: string;
  streak: string; best: string; bestHit: string; hits: string; totalHits: string; time: string; newBest: string; sec: string;
  pause: string; resume: string; restart: string; mute: string; unmute: string; quality: string; auto: string; high: string; low: string;
  items: Record<ItemId, { name: string; what: string }>;
  itemsLabel: string; on: string; off: string; blocked: string;
  plates: string; platesTip: string; plateSlots: readonly [string, string]; plateName: string; platePick: string; plateClear: string; plateBad: string; done: string;
  demo: string; controlsSolo: string; controlsDuo: string; close: string;
}

const zh: Copy = {
  title: '陀螺擂台', tagline: '撞停它、撞飛它、撞碎它。最後還在轉的贏。', back: '遊戲大廳',
  solo: '單人挑戰', duo: '雙人同機', howTo: '玩法',
  rules: ['按住拉繩，指針到亮區放手，陀螺轉得最久。', '走位和衝刺都會耗轉速。主動撞上去的一方占便宜。', '氣條滿了放必殺。對手蓄力時衝刺撞他，可以打斷。', '滾過去就能吃到道具。火盆會燒全場，鞭炮落地要快閃。'],
  pick: '選一顆陀螺', pickP: (n) => `${n}P 選陀螺`, difficulty: '難度', arena: '場地', start: '上場', random: '隨機',
  diff: { easy: '簡單', normal: '普通', hard: '困難' },
  arenas: {
    bowl: { name: '廟口銅盤', note: '深碗有牆，拚碰撞和耐力' },
    gates: { name: '三門擂台', note: '8 秒後開門，掉出去就輸' },
    drums: { name: '鼓山', note: '山頂集氣快，大鼓會彈人' },
  },
  tops: {
    ember: { name: '炮仔', role: '攻擊', feel: '快又兇，會自己畫弧線，但耗得快' },
    wok: { name: '鐵鼎', role: '防禦', feel: '最重最耐撞，轉向慢' },
    lotus: { name: '玉蓮', role: '持久', feel: '轉最久，怕被重擊' },
    heart: { name: '木心', role: '平衡', feel: '穩穩的，什麼都會一點' },
  },
  specials: {
    rush: { name: '連環炮', what: '瞄準後直線猛衝', dodge: '往旁邊閃！' },
    quake: { name: '千斤頓', what: '震開圈內的對手', dodge: '離開圈圈！' },
    siphon: { name: '借力', what: '吸住對手偷轉速', dodge: '拉開距離！' },
    riposte: { name: '回馬', what: '接下一擊，加倍奉還', dodge: '先別碰它！' },
  },
  stat: { power: '攻擊', weight: '重量', stamina: '持久', speed: '速度' }, specialLabel: '必殺', counterLabel: '反制',
  you: '你', ai: '電腦', p: (n) => `${n}P`, spin: '轉速', armor: '耐久', dash: '衝刺',
  round: (n) => `第 ${n} 局`, finalRound: '決勝局',
  pullKey: (k) => `按住 ${k} 拉繩`, pullTouch: '按住畫面拉繩', release: '亮區放手！', aimHint: '左右移動可瞄準', perfect: '完美發射', ready: '就緒',
  ends: { stop: '停轉', out: '出場', burst: '擊破', time: '時間到' },
  overtime: '加速衰減！', gatesOpen: '閘門開了！', interrupted: '打斷！', specialReady: (k) => `必殺好了！按 ${k}`, windupTip: '衝刺撞它可打斷',
  tips: ['走位撞過去，主動撞的人占便宜', '衝刺撞得更重，但會耗轉速'],
  win: '你贏了', lose: '你輸了', pWins: (n) => `${n} 獲勝`,
  next: '下一位挑戰者', rematch: '再戰一場', change: '換陀螺', home: '回標題',
  streak: '連勝', best: '最佳連勝', bestHit: '最重一擊', totalHits: '雙方總命中', hits: '命中', time: '用時', newBest: '新紀錄', sec: '秒',
  pause: '暫停', resume: '繼續', restart: '重新開始', mute: '關閉聲音', unmute: '開啟聲音', quality: '畫質', auto: '自動', high: '高', low: '低',
  demo: '展示模式：電腦對戰', controlsSolo: 'WASD／方向鍵 走位　空白鍵 衝刺　E 必殺', controlsDuo: '1P：WASD、F 衝刺、G 必殺　｜　2P：方向鍵、K 衝刺、L 必殺', close: '知道了',
  items: {
    spark: { name: '火花鋼圈', what: '撞擊更重，火花四濺' },
    fire: { name: '火盆', what: '全場著火 3 秒，大家都扣耐久' },
    tea: { name: '珍奶', what: '轉速回升' },
    bun: { name: '大肉包', what: '變大變重' },
    ice: { name: '剉冰', what: '地面結冰，全場打滑' },
    charm: { name: '平安符', what: '擋下一擊' },
    bang: { name: '鞭炮', what: '快閃，要炸了！' },
    swap: { name: '乾坤圈', what: '雙方換位' },
  },
  itemsLabel: '道具', on: '開', off: '關', blocked: '擋下了！',
  plates: '小頭貼', platesTip: '會顯示在陀螺頭上。圖片只存在這台裝置，不會上傳。', plateSlots: ['1P', '2P／對手'], plateName: '名字', platePick: '選圖片', plateClear: '清除', plateBad: '這個檔案讀不出圖片，請換一張', done: '完成',
};

const en: Copy = {
  title: 'Last Top Spinning', tagline: 'Stall it, shove it out, or smash it. Last top spinning wins.', back: 'All games',
  solo: 'Challenge', duo: 'Two players', howTo: 'How to play',
  rules: ['Hold to pull the cord. Let go in the bright zone for the longest spin.', 'Steering and dashing cost spin. Whoever rams first gets the better hit.', 'Fill the gauge to use your special. Dash into a charging rival to break it.', 'Roll over an item to use it. The brazier burns everyone, and firecrackers blow up fast.'],
  pick: 'Pick your top', pickP: (n) => `P${n}: pick a top`, difficulty: 'Level', arena: 'Arena', start: 'Enter', random: 'Random',
  diff: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
  arenas: {
    bowl: { name: 'Temple Gong', note: 'Deep walled bowl. Trade hits and outlast' },
    gates: { name: 'Three Gates', note: 'Gates drop at 8 s. Fall out and you lose' },
    drums: { name: 'Drum Hill', note: 'Hilltop fills your gauge. Drums bounce' },
  },
  tops: {
    ember: { name: 'Cracker', role: 'Attack', feel: 'Fast and fierce, curls as it runs, tires early' },
    wok: { name: 'Iron Wok', role: 'Defense', feel: 'Heaviest and toughest, slow to turn' },
    lotus: { name: 'Jade Lotus', role: 'Stamina', feel: 'Spins longest, hates big hits' },
    heart: { name: 'Heartwood', role: 'Balance', feel: 'Steady, a little of everything' },
  },
  specials: {
    rush: { name: 'Chain Blast', what: 'Lock on, then charge straight', dodge: 'Sidestep!' },
    quake: { name: 'Ton Drop', what: 'Shockwave blasts nearby tops', dodge: 'Get out of the ring!' },
    siphon: { name: 'Borrow', what: 'Pull in a rival and steal spin', dodge: 'Keep your distance!' },
    riposte: { name: 'Turnabout', what: 'Take one hit, return it harder', dodge: "Don't touch it!" },
  },
  stat: { power: 'Power', weight: 'Weight', stamina: 'Stamina', speed: 'Speed' }, specialLabel: 'Special', counterLabel: 'Counter',
  you: 'You', ai: 'CPU', p: (n) => `P${n}`, spin: 'Spin', armor: 'Armor', dash: 'Dash',
  round: (n) => `Round ${n}`, finalRound: 'Final round',
  pullKey: (k) => `Hold ${k} to pull`, pullTouch: 'Hold the screen to pull', release: 'Let go in the bright zone!', aimHint: 'Move sideways to aim', perfect: 'Perfect launch', ready: 'Ready',
  ends: { stop: 'Stalled', out: 'Ring out', burst: 'Smashed', time: 'Time up' },
  overtime: 'Spin fades faster!', gatesOpen: 'Gates open!', interrupted: 'Broken!', specialReady: (k) => `Special ready! ${k}`, windupTip: 'Dash into it to break it',
  tips: ['Steer into your rival. The rammer wins the clash', 'Dashing hits harder but costs spin'],
  win: 'You win', lose: 'You lose', pWins: (n) => `${n} wins`,
  next: 'Next challenger', rematch: 'Rematch', change: 'Change top', home: 'Title',
  streak: 'Streak', best: 'Best streak', bestHit: 'Hardest hit', totalHits: 'Combined hits', hits: 'Hits', time: 'Time', newBest: 'New best', sec: 's',
  pause: 'Paused', resume: 'Resume', restart: 'Restart', mute: 'Mute', unmute: 'Unmute', quality: 'Graphics', auto: 'Auto', high: 'High', low: 'Low',
  demo: 'Demo: CPU vs CPU', controlsSolo: 'WASD / arrows: steer   Space: dash   E: special', controlsDuo: 'P1: WASD, F dash, G special   |   P2: arrows, K dash, L special', close: 'Got it',
  items: {
    spark: { name: 'Spark Ring', what: 'Harder hits, sparks everywhere' },
    fire: { name: 'Brazier', what: 'Floor burns 3 s, everyone loses armor' },
    tea: { name: 'Bubble Tea', what: 'Spin restored' },
    bun: { name: 'Big Bun', what: 'Bigger and heavier' },
    ice: { name: 'Shaved Ice', what: 'Floor freezes, everyone slides' },
    charm: { name: 'Lucky Charm', what: 'Blocks one hit' },
    bang: { name: 'Firecracker', what: 'Run, it will blow!' },
    swap: { name: 'Twin Rings', what: 'Both tops trade places' },
  },
  itemsLabel: 'Items', on: 'On', off: 'Off', blocked: 'Blocked!',
  plates: 'Name tags', platesTip: 'Shown above the tops. Pictures stay on this device and are never uploaded.', plateSlots: ['P1', 'P2 / rival'], plateName: 'Name', platePick: 'Choose picture', plateClear: 'Clear', plateBad: 'That file could not be read as a picture. Try another', done: 'Done',
};

const ja: Copy = {
  title: 'けんかゴマ土俵', tagline: '止める、落とす、砕く。最後まで回っていた方の勝ち。', back: 'ゲーム一覧',
  solo: 'ひとりで挑戦', duo: 'ふたりで対戦', howTo: '遊び方',
  rules: ['長押しで紐を引き、光る所で離すと一番長く回る。', '移動もダッシュも回転を使う。先にぶつけた方が有利。', 'ゲージが満タンで必殺技。ため中の相手はダッシュで崩せる。', 'アイテムは上を通れば使える。火鉢は全員を焼き、爆竹はすぐ爆発する。'],
  pick: 'コマを選ぶ', pickP: (n) => `${n}P コマを選ぶ`, difficulty: '強さ', arena: '土俵', start: '勝負', random: 'ランダム',
  diff: { easy: 'やさしい', normal: 'ふつう', hard: '強い' },
  arenas: {
    bowl: { name: '銅鑼の皿', note: '深い皿と壁。打ち合いと粘り' },
    gates: { name: '三門の台', note: '8秒で門が開く。落ちたら負け' },
    drums: { name: '太鼓山', note: '頂上でゲージ加速。太鼓が弾く' },
  },
  tops: {
    ember: { name: '爆竹', role: '攻撃', feel: '速くて荒い。弧を描き、息切れも早い' },
    wok: { name: '鉄鍋', role: '防御', feel: '一番重くて頑丈。曲がるのは苦手' },
    lotus: { name: '玉蓮', role: '持久', feel: '一番長く回る。強打に弱い' },
    heart: { name: '木芯', role: 'バランス', feel: '安定型。何でもこなす' },
  },
  specials: {
    rush: { name: '連発', what: '狙いを定めて一直線に突進', dodge: '横へよけろ！' },
    quake: { name: '千斤落とし', what: '輪の中の相手を吹き飛ばす', dodge: '輪の外へ！' },
    siphon: { name: '借力', what: '引き寄せて回転を奪う', dodge: '離れろ！' },
    riposte: { name: '返し馬', what: '一撃を受けて倍で返す', dodge: '触るな！' },
  },
  stat: { power: '攻撃', weight: '重さ', stamina: '持久', speed: '速さ' }, specialLabel: '必殺', counterLabel: '対策',
  you: 'あなた', ai: 'CPU', p: (n) => `${n}P`, spin: '回転', armor: '耐久', dash: 'ダッシュ',
  round: (n) => `第${n}番`, finalRound: '決着の一番',
  pullKey: (k) => `${k} 長押しで紐を引く`, pullTouch: '画面を長押しで紐を引く', release: '光る所で離せ！', aimHint: '左右で狙いを変える', perfect: '会心の投げ', ready: '準備よし',
  ends: { stop: '停止', out: '場外', burst: '粉砕', time: '時間切れ' },
  overtime: '回転が急減！', gatesOpen: '門が開いた！', interrupted: '崩した！', specialReady: (k) => `必殺OK！ ${k}`, windupTip: 'ダッシュで崩せる',
  tips: ['相手へ向かって動こう。先に当てた方が有利', 'ダッシュは強いが回転を使う'],
  win: 'あなたの勝ち', lose: 'あなたの負け', pWins: (n) => `${n} の勝ち`,
  next: '次の挑戦者', rematch: 'もう一番', change: 'コマを変える', home: 'タイトル',
  streak: '連勝', best: '最高連勝', bestHit: '最大の一撃', totalHits: '合計命中数', hits: '命中', time: '時間', newBest: '新記録', sec: '秒',
  pause: '一時停止', resume: '続ける', restart: '最初から', mute: '音を消す', unmute: '音を出す', quality: '画質', auto: '自動', high: '高', low: '低',
  demo: 'デモ：CPU対戦', controlsSolo: 'WASD・矢印 移動　スペース ダッシュ　E 必殺', controlsDuo: '1P：WASD、F ダッシュ、G 必殺　｜　2P：矢印、K ダッシュ、L 必殺', close: 'わかった',
  items: {
    spark: { name: '火花リング', what: '当たりが重くなり火花が散る' },
    fire: { name: '火鉢', what: '土俵が3秒炎上、全員の耐久が減る' },
    tea: { name: 'タピオカ', what: '回転が回復' },
    bun: { name: '大肉まん', what: '大きく重くなる' },
    ice: { name: 'かき氷', what: '床が凍って全員すべる' },
    charm: { name: 'お守り', what: '一撃を防ぐ' },
    bang: { name: '爆竹束', what: '逃げろ、爆発する！' },
    swap: { name: '入れ替え輪', what: '二人の位置が入れ替わる' },
  },
  itemsLabel: 'アイテム', on: 'あり', off: 'なし', blocked: '防いだ！',
  plates: '名札', platesTip: 'コマの上に表示。画像はこの端末だけに保存され、送信されません。', plateSlots: ['1P', '2P／相手'], plateName: '名前', platePick: '画像を選ぶ', plateClear: '消す', plateBad: '画像として読めません。別のファイルを選んでください', done: '完了',
};

const ko: Copy = {
  title: '팽이 한판', tagline: '멈추게 하고, 밀어내고, 부숴라. 끝까지 도는 팽이가 이긴다.', back: '게임 목록',
  solo: '혼자 도전', duo: '둘이서 대결', howTo: '방법',
  rules: ['길게 눌러 줄을 당기고 밝은 곳에서 놓으면 가장 오래 돈다.', '이동과 돌진은 회전을 쓴다. 먼저 들이받는 쪽이 유리하다.', '게이지가 차면 필살기. 기 모으는 상대는 돌진으로 끊는다.', '아이템은 지나가면 쓴다. 화로는 모두를 태우고 폭죽은 곧 터진다.'],
  pick: '팽이 고르기', pickP: (n) => `${n}P 팽이 고르기`, difficulty: '난이도', arena: '경기장', start: '입장', random: '무작위',
  diff: { easy: '쉬움', normal: '보통', hard: '어려움' },
  arenas: {
    bowl: { name: '징 그릇', note: '깊은 그릇과 벽. 난타와 지구력' },
    gates: { name: '세 문', note: '8초 뒤 문이 열린다. 떨어지면 진다' },
    drums: { name: '북산', note: '정상은 게이지 가속, 북은 튕긴다' },
  },
  tops: {
    ember: { name: '폭죽', role: '공격', feel: '빠르고 사납다. 휘어 달리고 빨리 지친다' },
    wok: { name: '무쇠솥', role: '방어', feel: '가장 무겁고 단단하다. 방향 전환은 느리다' },
    lotus: { name: '옥연꽃', role: '지구력', feel: '가장 오래 돈다. 강타에 약하다' },
    heart: { name: '나무심', role: '균형', feel: '안정적이고 두루 잘한다' },
  },
  specials: {
    rush: { name: '연발', what: '조준 후 직선 돌격', dodge: '옆으로 피해!' },
    quake: { name: '천근추', what: '원 안의 상대를 날린다', dodge: '원 밖으로!' },
    siphon: { name: '힘 빌리기', what: '끌어당겨 회전을 훔친다', dodge: '거리를 벌려!' },
    riposte: { name: '되치기', what: '한 방 받고 배로 갚는다', dodge: '건드리지 마!' },
  },
  stat: { power: '공격', weight: '무게', stamina: '지구력', speed: '속도' }, specialLabel: '필살', counterLabel: '대응',
  you: '나', ai: 'CPU', p: (n) => `${n}P`, spin: '회전', armor: '내구', dash: '돌진',
  round: (n) => `${n}라운드`, finalRound: '결승 라운드',
  pullKey: (k) => `${k} 길게 눌러 줄 당기기`, pullTouch: '화면을 길게 눌러 줄 당기기', release: '밝은 곳에서 놓기!', aimHint: '좌우로 조준', perfect: '완벽한 발사', ready: '준비',
  ends: { stop: '멈춤', out: '장외', burst: '파괴', time: '시간 종료' },
  overtime: '회전 급감!', gatesOpen: '문이 열렸다!', interrupted: '끊었다!', specialReady: (k) => `필살기 준비! ${k}`, windupTip: '돌진하면 끊을 수 있다',
  tips: ['상대에게 달려들자. 먼저 받는 쪽이 유리', '돌진은 강하지만 회전을 쓴다'],
  win: '승리', lose: '패배', pWins: (n) => `${n} 승리`,
  next: '다음 도전자', rematch: '한판 더', change: '팽이 바꾸기', home: '처음으로',
  streak: '연승', best: '최고 연승', bestHit: '최강 일격', totalHits: '총 적중 수', hits: '적중', time: '시간', newBest: '신기록', sec: '초',
  pause: '일시정지', resume: '계속', restart: '다시 시작', mute: '소리 끄기', unmute: '소리 켜기', quality: '화질', auto: '자동', high: '높음', low: '낮음',
  demo: '데모: CPU 대결', controlsSolo: 'WASD·방향키 이동   스페이스 돌진   E 필살', controlsDuo: '1P: WASD, F 돌진, G 필살   |   2P: 방향키, K 돌진, L 필살', close: '알겠어요',
  items: {
    spark: { name: '불꽃 고리', what: '충돌이 강해지고 불꽃이 튄다' },
    fire: { name: '화로', what: '3초간 불바다, 모두 내구 감소' },
    tea: { name: '버블티', what: '회전 회복' },
    bun: { name: '왕만두', what: '커지고 무거워진다' },
    ice: { name: '빙수', what: '바닥이 얼어 모두 미끄러진다' },
    charm: { name: '부적', what: '한 방을 막는다' },
    bang: { name: '폭죽 다발', what: '피해, 곧 터진다!' },
    swap: { name: '자리바꿈 고리', what: '둘의 자리가 바뀐다' },
  },
  itemsLabel: '아이템', on: '켬', off: '끔', blocked: '막았다!',
  plates: '이름표', platesTip: '팽이 위에 표시된다. 사진은 이 기기에만 저장되고 업로드되지 않는다.', plateSlots: ['1P', '2P / 상대'], plateName: '이름', platePick: '사진 선택', plateClear: '지우기', plateBad: '사진으로 읽을 수 없는 파일입니다. 다른 파일을 골라 주세요', done: '완료',
};

export const COPY: Record<Locale, Copy> = { 'zh-TW': zh, en, ja, ko };

/** Same key the lobby writes, so the language carries over in both directions. */
const KEY = 'pawty_portal_locale';
export function loadLocale(param: string | null): Locale {
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  return LOCALES.find((l) => l === param) ?? LOCALES.find((l) => l === saved) ?? 'zh-TW';
}
export function saveLocale(l: Locale): void {
  try { localStorage.setItem(KEY, l); } catch { /* storage blocked */ }
}
