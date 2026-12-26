import type { LoseCause, PlatformKind } from './types';

export type Locale = 'zh-TW' | 'en' | 'ja' | 'ko';
export const LOCALES: Locale[] = ['zh-TW', 'en', 'ja', 'ko'];
export const LOCALE_LABEL: Record<Locale, string> = { 'zh-TW': '繁中', en: 'EN', ja: '日本語', ko: '한국어' };

export interface Copy {
  title: string;
  docTitle: string;
  sub: string;
  start: string;
  keys: string;
  touch: string;
  lobby: string;
  best: (floor: number, score: number) => string;
  noBest: string;
  floorUnit: string;
  score: string;
  streak: string;
  mute: string;
  unmute: string;
  pause: string;
  paused: string;
  pausedSub: string;
  pausedAuto: string;
  resume: string;
  restart: string;
  toTitle: string;
  quality: (low: boolean) => string;
  demo: string;
  again: string;
  againKey: string;
  newBest: string;
  hintMove: string;
  hintTop: string;
  hintBottom: string;
  tapLeft: string;
  tapRight: string;
  bestLine: string;
  themes: string[];
  themeLine: string[];
  kinds: Record<Exclude<PlatformKind, 'normal'>, [string, string]>;
  pop: {
    graze: string;
    close: string;
    dive: (n: number) => string;
    heal: string;
    full: string;
    streak: (n: number) => string;
  };
  lose: Record<LoseCause, string>;
  loseSpike: string[];
  /** 依死因與最後踩的平台給一句可行動的提示 */
  tips: Record<LoseCause, string> & Partial<Record<`pit-${PlatformKind}`, string>>;
  hits: string;
  noHits: string;
  hitCeiling: string;
  hitSpike: string;
  statStreak: string;
  statGraze: string;
  statBottle: string;
  ranks: [string, string, string, string, string, string];
  duel: {
    start: string;
    rule: string;
    touch: string;
    win: (n: number) => string;
    draw: string;
    lose: Record<LoseCause, (n: number) => string>;
    stomp: string;
    tally: string;
    again: string;
  };
}

export const RANK_FLOORS = [0, 15, 35, 65, 100, 160];

export const COPY: Record<Locale, Copy> = {
  'zh-TW': {
    title: '垃圾車等等我',
    docTitle: '垃圾車等等我 — 2am 直播小遊戲 VTuber Playbox',
    sub: '音樂響了，提著垃圾往樓下衝！',
    start: '開始追車',
    keys: '← → 或 A D 移動',
    touch: '按住畫面左邊或右邊移動',
    lobby: '大廳',
    best: (f, s) => `最佳 B${f}・${s} 分`,
    noBest: '還沒有紀錄',
    floorUnit: '樓',
    score: '分數',
    streak: '連續下樓',
    mute: '關閉聲音',
    unmute: '開啟聲音',
    pause: '暫停',
    paused: '先喘口氣',
    pausedSub: '垃圾車也在等紅燈。',
    pausedAuto: '你切走了，先幫你暫停。',
    resume: '繼續追',
    restart: '重新開始',
    toTitle: '回標題',
    quality: (low) => `畫質：${low ? '省電' : '高'}`,
    demo: 'AI 自動遊玩中',
    again: '再追一次',
    againKey: '按空白鍵或 Enter 也可以',
    newBest: '個人新紀錄',
    hintMove: '走出邊緣，往下跳',
    hintTop: '太慢會被夾到',
    hintBottom: '太快會掉進垃圾車',
    tapLeft: '左',
    tapRight: '右',
    bestLine: '你的最佳紀錄',
    themes: ['老公寓', '夜市', '百貨公司', '地下停車場', '地底溫泉'],
    themeLine: ['垃圾車在樓下了', '垃圾車開進夜市了', '垃圾車開進百貨公司了', '垃圾車鑽進停車場了', '垃圾車泡溫泉去了'],
    kinds: {
      conveyor: ['輸送帶', '會把你往箭頭方向送'],
      spike: ['尖刺', '不能踩，從旁邊落下'],
      crumble: ['裂開的板子', '踩了馬上走'],
      bounce: ['彈簧床', '會被彈高，趁機橫移'],
      moving: ['吊籃', '看準位置再跳'],
      flip: ['活板門', '抖動時快離開'],
    },
    pop: {
      graze: '擦邊',
      close: '好險',
      dive: (n) => `一口氣 ${n} 樓`,
      heal: '體力 +1',
      full: '體力已滿',
      streak: (n) => `連續 ${n}`,
    },
    lose: { ceiling: '被樓上的鐵捲門夾扁了', spike: '被扎到沒力了', pit: '掉進垃圾車，被當垃圾收走了' },
    loseSpike: ['被仙人掌扎到沒力了', '被烤肉竹籤戳到沒力了', '被高跟鞋戳到沒力了', '被破胎釘刺到沒力了', '被石筍戳到沒力了'],
    tips: {
      ceiling: '畫面上半部很危險，落地後別停，馬上找下一層。',
      spike: '落下時看影子，影子在尖刺上就往旁邊移。',
      pit: '快到畫面底部時別急著跳，等鏡頭跟上再走。',
      'pit-crumble': '裂開的板子只撐 0.6 秒，踩上去前先想好下一步。',
      'pit-flip': '活板門抖動就是要打開了，看到就先離開。',
      'pit-bounce': '被彈起來時先看下面，再決定往哪邊落。',
      'pit-conveyor': '輸送帶會多送你一段，提早反方向煞車。',
    },
    hits: '這局受傷',
    noHits: '毫髮無傷，只是衝太快',
    hitCeiling: '鐵捲門',
    hitSpike: '尖刺',
    statStreak: '最長連續',
    statGraze: '驚險閃過',
    statBottle: '回收瓶',
    ranks: ['才剛穿好拖鞋', '聽到音樂才出門', '巷口攔截手', '社區追車冠軍', '清潔隊想挖角', '垃圾車看到你會加速'],
    duel: {
      start: '雙人對戰',
      rule: '先出局的人輸。可以推人，也可以踩頭',
      touch: '左半邊 1P，右半邊 2P',
      win: (n) => `${n}P 贏了`,
      draw: '同時出局，平手',
      lose: { ceiling: (n) => `${n}P 被鐵捲門夾扁了`, spike: (n) => `${n}P 被扎到沒力了`, pit: (n) => `${n}P 掉進垃圾車了` },
      stomp: '踩頭',
      tally: '勝場',
      again: '再比一場',
    },
  },
  en: {
    title: 'Wait Up, Trash Truck!',
    docTitle: 'Wait Up, Trash Truck! — VTuber Playbox',
    sub: 'The truck is playing its song. Grab the trash and run downstairs!',
    start: 'Start running',
    keys: '← → or A D to move',
    touch: 'Hold the left or right side to move',
    lobby: 'Lobby',
    best: (f, s) => `Best B${f} · ${s} pts`,
    noBest: 'No record yet',
    floorUnit: 'floors',
    score: 'Score',
    streak: 'Streak',
    mute: 'Mute',
    unmute: 'Unmute',
    pause: 'Pause',
    paused: 'Catch your breath',
    pausedSub: 'The truck hit a red light too.',
    pausedAuto: 'You switched away, so we paused.',
    resume: 'Keep running',
    restart: 'Restart',
    toTitle: 'Title screen',
    quality: (low) => `Graphics: ${low ? 'Low' : 'High'}`,
    demo: 'AI is playing',
    again: 'Run again',
    againKey: 'or press Space / Enter',
    newBest: 'New personal best',
    hintMove: 'Walk off the edge to drop',
    hintTop: 'Too slow and it bites',
    hintBottom: 'Too fast and you fall in',
    tapLeft: 'Left',
    tapRight: 'Right',
    bestLine: 'Your best',
    themes: ['Old Apartment', 'Night Market', 'Department Store', 'Parking Garage', 'Deep Hot Spring'],
    themeLine: ['The truck is downstairs', 'The truck is in the night market', 'The truck is in the store', 'The truck is in the garage', 'The truck is having a soak'],
    kinds: {
      conveyor: ['Conveyor', 'Carries you along the arrows'],
      spike: ['Spikes', 'Never land here. Drop beside it'],
      crumble: ['Cracked board', 'Step on it, then leave fast'],
      bounce: ['Trampoline', 'Throws you up. Steer in the air'],
      moving: ['Gondola', 'Watch where it goes, then jump'],
      flip: ['Trapdoor', 'Leave when it rattles'],
    },
    pop: {
      graze: 'Close shave',
      close: 'Phew',
      dive: (n) => `${n} floors at once`,
      heal: 'Health +1',
      full: 'Health full',
      streak: (n) => `Streak ${n}`,
    },
    lose: { ceiling: 'Flattened by the shutter', spike: 'Poked one time too many', pit: 'Fell in and got collected as trash' },
    loseSpike: ['Worn out by cactus needles', 'Worn out by BBQ skewers', 'Worn out by stiletto heels', 'Worn out by tire spikes', 'Worn out by stalagmites'],
    tips: {
      ceiling: 'The top half is dangerous. Land, then go straight for the next floor.',
      spike: 'Watch your shadow. If it is on spikes, steer aside.',
      pit: 'Near the bottom, wait for the view to catch up before you jump.',
      'pit-crumble': 'Cracked boards last 0.6 seconds. Plan the next step first.',
      'pit-flip': 'A rattling trapdoor is about to open. Leave right away.',
      'pit-bounce': 'In the air, look down first, then pick a side.',
      'pit-conveyor': 'Conveyors push you further. Brake early.',
    },
    hits: 'Hits taken',
    noHits: 'Not a scratch, just too fast',
    hitCeiling: 'Shutter',
    hitSpike: 'Spikes',
    statStreak: 'Best streak',
    statGraze: 'Close calls',
    statBottle: 'Bottles',
    ranks: ['Still finding slippers', 'Left when the song started', 'Corner interceptor', 'Block champion', 'Scouted by the crew', 'The truck speeds up for you'],
    duel: {
      start: '2 players',
      rule: 'First one out loses. Shoving and head stomps are allowed',
      touch: 'Left half is 1P, right half is 2P',
      win: (n) => `${n}P wins`,
      draw: 'Both out at once. Draw',
      lose: { ceiling: (n) => `${n}P was flattened by the shutter`, spike: (n) => `${n}P was poked too many times`, pit: (n) => `${n}P fell into the truck` },
      stomp: 'Stomp',
      tally: 'Wins',
      again: 'Rematch',
    },
  },
  ja: {
    title: '待って！ゴミ収集車',
    docTitle: '待って！ゴミ収集車 — VTuber Playbox',
    sub: 'あの曲が聞こえたら、ゴミ袋を持って下へ走れ！',
    start: '追いかける',
    keys: '← → または A D で移動',
    touch: '画面の左右を押して移動',
    lobby: 'ロビー',
    best: (f, s) => `ベスト B${f}・${s}点`,
    noBest: 'まだ記録なし',
    floorUnit: '階',
    score: 'スコア',
    streak: '連続',
    mute: '音を消す',
    unmute: '音を出す',
    pause: '一時停止',
    paused: 'ひと休み',
    pausedSub: '収集車も赤信号で待っています。',
    pausedAuto: '画面を離れたので止めておきました。',
    resume: '続ける',
    restart: '最初から',
    toTitle: 'タイトルへ',
    quality: (low) => `画質：${low ? '軽量' : '高'}`,
    demo: 'AIがプレイ中',
    again: 'もう一度追う',
    againKey: 'スペースか Enter でもOK',
    newBest: '自己ベスト更新',
    hintMove: '端から下へ飛び降りよう',
    hintTop: '遅いと挟まれる',
    hintBottom: '速すぎると落ちる',
    tapLeft: '左',
    tapRight: '右',
    bestLine: '自己ベスト',
    themes: ['古いアパート', '夜市', 'デパート', '地下駐車場', '地底温泉'],
    themeLine: ['収集車は下にいる', '収集車が夜市に入った', '収集車がデパートに入った', '収集車が駐車場に入った', '収集車が温泉に入った'],
    kinds: {
      conveyor: ['ベルトコンベア', '矢印の方向へ運ばれる'],
      spike: ['トゲ', '踏まずに横を落ちよう'],
      crumble: ['ひび割れ板', '乗ったらすぐ移動'],
      bounce: ['トランポリン', '跳ねたら横へ動こう'],
      moving: ['ゴンドラ', '動きを見て飛び乗ろう'],
      flip: ['落とし戸', '揺れたらすぐ離れよう'],
    },
    pop: {
      graze: 'ギリギリ',
      close: 'セーフ',
      dive: (n) => `一気に${n}階`,
      heal: '体力 +1',
      full: '体力満タン',
      streak: (n) => `${n}連続`,
    },
    lose: { ceiling: 'シャッターに挟まれた', spike: '刺されて力尽きた', pit: '収集車に落ちて回収された' },
    loseSpike: ['サボテンに刺されて力尽きた', '竹串に刺されて力尽きた', 'ハイヒールに刺されて力尽きた', 'パンク釘に刺されて力尽きた', '石筍に刺されて力尽きた'],
    tips: {
      ceiling: '画面の上半分は危険。着地したらすぐ次の階へ。',
      spike: '影を見よう。トゲの上に影があれば横へ。',
      pit: '画面の下では、カメラが追いつくのを待とう。',
      'pit-crumble': 'ひび割れ板は0.6秒で崩れる。先に次を決めよう。',
      'pit-flip': '揺れたらもうすぐ開く合図。すぐ離れよう。',
      'pit-bounce': '跳ねたら、まず下を見てから左右を決めよう。',
      'pit-conveyor': 'ベルトに余分に運ばれる。早めにブレーキ。',
    },
    hits: '受けたダメージ',
    noHits: '無傷。急ぎすぎただけ',
    hitCeiling: 'シャッター',
    hitSpike: 'トゲ',
    statStreak: '最長連続',
    statGraze: '間一髪',
    statBottle: 'ボトル',
    ranks: ['まだスリッパを探し中', '曲が鳴ってから出発', '路地の先回り名人', '町内チャンピオン', '清掃員にスカウト', '収集車が逃げ出す速さ'],
    duel: {
      start: '2人対戦',
      rule: '先に脱落したら負け。押しても踏んでもOK',
      touch: '左半分が1P、右半分が2P',
      win: (n) => `${n}Pの勝ち`,
      draw: '同時に脱落、引き分け',
      lose: { ceiling: (n) => `${n}Pがシャッターに挟まれた`, spike: (n) => `${n}Pが刺されて力尽きた`, pit: (n) => `${n}Pが収集車に落ちた` },
      stomp: '踏みつけ',
      tally: '勝ち数',
      again: 'もう一戦',
    },
  },
  ko: {
    title: '쓰레기차야 기다려!',
    docTitle: '쓰레기차야 기다려! — VTuber Playbox',
    sub: '그 노래가 들리면 쓰레기를 들고 아래로 달려요!',
    start: '쫓아가기',
    keys: '← → 또는 A D로 이동',
    touch: '화면 왼쪽이나 오른쪽을 눌러 이동',
    lobby: '로비',
    best: (f, s) => `최고 B${f} · ${s}점`,
    noBest: '아직 기록 없음',
    floorUnit: '층',
    score: '점수',
    streak: '연속',
    mute: '소리 끄기',
    unmute: '소리 켜기',
    pause: '일시정지',
    paused: '잠깐 숨 고르기',
    pausedSub: '쓰레기차도 빨간불에 걸렸어요.',
    pausedAuto: '화면을 벗어나서 멈춰 뒀어요.',
    resume: '계속 쫓기',
    restart: '다시 시작',
    toTitle: '처음 화면',
    quality: (low) => `화질: ${low ? '낮음' : '높음'}`,
    demo: 'AI가 플레이 중',
    again: '다시 쫓기',
    againKey: '스페이스나 Enter도 돼요',
    newBest: '개인 신기록',
    hintMove: '끝까지 걸어가 뛰어내려요',
    hintTop: '느리면 끼여요',
    hintBottom: '너무 빠르면 빠져요',
    tapLeft: '왼쪽',
    tapRight: '오른쪽',
    bestLine: '내 최고 기록',
    themes: ['오래된 아파트', '야시장', '백화점', '지하 주차장', '땅속 온천'],
    themeLine: ['쓰레기차가 아래에 있어요', '쓰레기차가 야시장에 왔어요', '쓰레기차가 백화점에 왔어요', '쓰레기차가 주차장에 왔어요', '쓰레기차가 온천에 왔어요'],
    kinds: {
      conveyor: ['컨베이어', '화살표 쪽으로 밀려요'],
      spike: ['가시', '밟지 말고 옆으로 떨어져요'],
      crumble: ['금 간 판자', '밟으면 바로 떠나요'],
      bounce: ['트램펄린', '튀어 오르면 옆으로 움직여요'],
      moving: ['곤돌라', '움직임을 보고 뛰어요'],
      flip: ['함정문', '흔들리면 바로 떠나요'],
    },
    pop: {
      graze: '아슬아슬',
      close: '휴, 살았다',
      dive: (n) => `한 번에 ${n}층`,
      heal: '체력 +1',
      full: '체력 가득',
      streak: (n) => `${n}연속`,
    },
    lose: { ceiling: '셔터에 납작해졌어요', spike: '찔려서 지쳤어요', pit: '쓰레기차에 빠져 수거됐어요' },
    loseSpike: ['선인장에 찔려 지쳤어요', '꼬치에 찔려 지쳤어요', '하이힐에 찔려 지쳤어요', '타이어 가시에 찔려 지쳤어요', '석순에 찔려 지쳤어요'],
    tips: {
      ceiling: '화면 위쪽은 위험해요. 착지하면 바로 다음 층으로 가요.',
      spike: '그림자를 보세요. 가시 위에 있으면 옆으로 피해요.',
      pit: '화면 아래쪽에서는 카메라가 따라올 때까지 기다려요.',
      'pit-crumble': '금 간 판자는 0.6초만 버텨요. 다음 길을 먼저 정해요.',
      'pit-flip': '흔들리면 곧 열려요. 바로 떠나요.',
      'pit-bounce': '튀어 오르면 아래를 먼저 보고 방향을 정해요.',
      'pit-conveyor': '컨베이어가 더 밀어내요. 일찍 멈춰요.',
    },
    hits: '받은 피해',
    noHits: '다친 곳 없이 너무 빨랐어요',
    hitCeiling: '셔터',
    hitSpike: '가시',
    statStreak: '최장 연속',
    statGraze: '아슬아슬',
    statBottle: '재활용 병',
    ranks: ['아직 슬리퍼 찾는 중', '노래 듣고 출발', '골목 길목 지킴이', '동네 챔피언', '수거팀이 탐내는 인재', '쓰레기차가 도망가는 속도'],
    duel: {
      start: '2인 대전',
      rule: '먼저 탈락하면 져요. 밀거나 밟아도 돼요',
      touch: '왼쪽 절반은 1P, 오른쪽 절반은 2P',
      win: (n) => `${n}P 승리`,
      draw: '동시 탈락, 무승부',
      lose: { ceiling: (n) => `${n}P가 셔터에 끼였어요`, spike: (n) => `${n}P가 찔려서 지쳤어요`, pit: (n) => `${n}P가 쓰레기차에 빠졌어요` },
      stomp: '밟기',
      tally: '승수',
      again: '한 판 더',
    },
  },
};

export function detectLocale(): Locale {
  const ok = (v: string | null): v is Locale => v !== null && (LOCALES as string[]).includes(v);
  const q = new URLSearchParams(window.location.search).get('lang');
  if (ok(q)) return q;
  try {
    const saved = window.localStorage.getItem('pawty_portal_locale') ?? window.localStorage.getItem('pawty_locale');
    if (ok(saved)) return saved;
  } catch {
    // 無痕模式可能擋住儲存空間
  }
  return 'zh-TW';
}
