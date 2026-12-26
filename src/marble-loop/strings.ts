/** 彈珠機的全部介面文字。四種語言必須有相同的鍵，由型別保證。 */
const zh = {
  back: '回遊戲大廳', lobby: '大廳', done: '已完成', laps: '圈', last: '上一圈', sec: '秒', panel: '機台控制',
  count: '鋼珠數量', minus: '拿走一顆鋼珠', plus: '投入一顆鋼珠', random: '亂數', camera: '鏡頭',
  orbit: '環繞', follow: '跟拍', director: '導播', free: '自由', race: '彈珠大賽', speed: '切換速度', hide: '隱藏',
  play: '繼續', pause: '暫停', soundOn: '開啟聲音', soundOff: '靜音', hidden: '介面已隱藏，按 H 或點一下畫面叫回',
  balls: (n: number) => `${n} 顆`, max: (n: number) => `最多 ${n} 顆`,
  noWebgl: '這個瀏覽器無法啟動 WebGL，請更新瀏覽器或開啟硬體加速後再試。',
  title: '押誰會贏？',
  hint: '點一顆幫它加油，比賽中可以推它一把。落後的珠子比較容易走捷徑，最後一刻都可能翻盤。',
  lapCount: '圈數', laps2: '2 圈，約 2 分半', laps3: '3 圈，約 4 分', rename: '改名字', nameHint: '一行一個名字，2 到 12 顆',
  chat: '讓聊天室觀眾參賽', channel: 'Twitch 頻道名稱', connect: '連線',
  badChannel: '頻道名稱不對，請填 3 到 25 個英數字或底線。',
  chatHint: '觀眾打 !join 報名，比賽中打 !boost 幫自己加速。只讀聊天室，不需登入。',
  online: (c: string) => `已連上 ${c}，觀眾打 !join 就會出現在名單。`, connecting: (c: string) => `正在連線到 ${c}…`,
  offline: '連線中斷，正在重試…', kickHint: '點名字就能移除該觀眾，這次開著頁面期間都不能再報名。', kick: (n: string) => `移除 ${n}`,
  start: '開始比賽', startWith: (n: string) => `押 ${n}，開始比賽`, sandbox: '回沙盒', quit: '離開比賽', toDirector: '回到導播',
  startsIn: (n: number) => `${n} 秒後開始`, go: '放！', goal: '終點',
  lead: (a: string, b: string) => `${a} 超過 ${b}，衝上第一！`, climb: (a: string, r: number) => `${a} 一口氣追到第 ${r}`,
  lastLap: (a: string) => `最後一圈！${a} 領先`, boosted: (a: string) => `${a} 被推了一把！`,
  wins: (a: string) => `${a} 奪冠！`, place: (a: string, r: number) => `${a} 第 ${r} 名`, joinedNext: (a: string) => `${a} 報名了下一場`,
  lapOf: (a: number, b: number) => `第 ${a}／${b} 圈`, champion: '冠軍', leader: '領先',
  push: (a: string) => `推 ${a} 一把`, pushed: '已經推過了', right: '你押對了！', streak: (n: number) => `你押對了！連續 ${n} 場`,
  wrong: (a: string, r: number) => `你押的 ${a} 拿到第 ${r} 名`, again: '再來一場', copy: '複製戰績', copied: '已複製', noCopy: '瀏覽器不允許複製',
  share: '彈珠大賽冠軍：',
  names: ['珍珠', '貢丸', '芋圓', '湯圓', '地瓜球', '魚丸', '花生', '龍眼', '蛋黃', '梅子', '軟糖', '荔枝'],
};
export type Strings = typeof zh;

const en: Strings = {
  back: 'Back to the game lobby', lobby: 'Lobby', done: 'Laps', laps: '', last: 'Last lap', sec: 's', panel: 'Machine controls',
  count: 'Number of marbles', minus: 'Remove a marble', plus: 'Add a marble', random: 'Chaos', camera: 'Camera',
  orbit: 'Orbit', follow: 'Follow', director: 'Director', free: 'Free', race: 'Marble race', speed: 'Change speed', hide: 'Hide',
  play: 'Resume', pause: 'Pause', soundOn: 'Unmute', soundOff: 'Mute', hidden: 'Controls hidden. Press H or tap the screen to bring them back.',
  balls: (n) => `${n}`, max: (n) => `${n} marbles at most`,
  noWebgl: 'This browser could not start WebGL. Update it or turn on hardware acceleration, then try again.',
  title: 'Who will win?',
  hint: 'Pick a marble to back. You get one push during the race. Marbles that fall behind find the shortcut more often, so any lead can vanish.',
  lapCount: 'Laps', laps2: '2 laps, 2½ min', laps3: '3 laps, 4 min', rename: 'Change names', nameHint: 'One name per line, 2 to 12 marbles',
  chat: 'Let chat race', channel: 'Twitch channel name', connect: 'Connect',
  badChannel: 'That is not a channel name. Use 3 to 25 letters, numbers or underscores.',
  chatHint: 'Viewers type !join to enter and !boost to push their marble. Chat is read-only, no login needed.',
  online: (c) => `Connected to ${c}. Viewers who type !join appear in the lineup.`, connecting: (c) => `Connecting to ${c}…`,
  offline: 'Connection lost. Trying again…', kickHint: 'Tap a name to remove that viewer. They cannot rejoin while this page stays open.', kick: (n) => `Remove ${n}`,
  start: 'Start race', startWith: (n) => `Back ${n} and start`, sandbox: 'Back to sandbox', quit: 'Leave race', toDirector: 'Director camera',
  startsIn: (n) => `Starts in ${n} s`, go: 'Go!', goal: 'Finish',
  lead: (a, b) => `${a} passes ${b} for the lead!`, climb: (a, r) => `${a} charges up to #${r}`,
  lastLap: (a) => `Final lap! ${a} leads`, boosted: (a) => `${a} gets a push!`,
  wins: (a) => `${a} wins!`, place: (a, r) => `${a} takes #${r}`, joinedNext: (a) => `${a} joins the next race`,
  lapOf: (a, b) => `Lap ${a}/${b}`, champion: 'Winner', leader: 'Leader',
  push: (a) => `Push ${a}`, pushed: 'Push used', right: 'You called it!', streak: (n) => `You called it! ${n} in a row`,
  wrong: (a, r) => `Your pick ${a} came in #${r}`, again: 'Race again', copy: 'Copy result', copied: 'Copied', noCopy: 'Copying is blocked',
  share: 'Marble race podium: ',
  names: ['Boba', 'Meatball', 'Taro', 'Mochi', 'Gumball', 'Olive', 'Peanut', 'Lychee', 'Yolk', 'Plum', 'Jelly', 'Truffle'],
};

const ja: Strings = {
  back: 'ゲームロビーに戻る', lobby: 'ロビー', done: '完走', laps: '周', last: '前の周', sec: '秒', panel: 'マシンの操作',
  count: 'ビー玉の数', minus: 'ビー玉を1個減らす', plus: 'ビー玉を1個入れる', random: 'ランダム', camera: 'カメラ',
  orbit: '周回', follow: '追跡', director: '中継', free: '自由', race: 'ビー玉レース', speed: '速度を変える', hide: '隠す',
  play: '再開', pause: '一時停止', soundOn: '音を出す', soundOff: 'ミュート', hidden: '操作パネルを隠しました。Hキーか画面タップで戻ります',
  balls: (n) => `${n}個`, max: (n) => `最大${n}個です`,
  noWebgl: 'このブラウザではWebGLを起動できません。更新するか、ハードウェアアクセラレーションを有効にしてください。',
  title: 'どれが勝つ？',
  hint: '応援するビー玉を選ぼう。レース中に1回だけ押せます。遅れている玉ほど近道に入りやすく、最後まで逆転があります。',
  lapCount: '周回数', laps2: '2周、約2分半', laps3: '3周、約4分', rename: '名前を変える', nameHint: '1行に1つ、2〜12個',
  chat: '視聴者を参加させる', channel: 'Twitchチャンネル名', connect: '接続',
  badChannel: 'チャンネル名が正しくありません。英数字と下線で3〜25文字にしてください。',
  chatHint: '視聴者は !join で参加、レース中は !boost で加速。チャットを読むだけで、ログインは不要です。',
  online: (c) => `${c} に接続しました。!join した人が一覧に出ます。`, connecting: (c) => `${c} に接続中…`,
  offline: '接続が切れました。再試行中…', kickHint: '名前を押すとその視聴者を外します。このページを開いている間は再参加できません。', kick: (n) => `${n} を外す`,
  start: 'レース開始', startWith: (n) => `${n} を応援して開始`, sandbox: 'マシンに戻る', quit: 'レースをやめる', toDirector: '中継に戻す',
  startsIn: (n) => `あと${n}秒で開始`, go: 'スタート！', goal: 'ゴール',
  lead: (a, b) => `${a} が ${b} を抜いて首位！`, climb: (a, r) => `${a} が一気に${r}位へ`,
  lastLap: (a) => `最終周！首位は ${a}`, boosted: (a) => `${a} がひと押しされた！`,
  wins: (a) => `${a} 優勝！`, place: (a, r) => `${a} ${r}位`, joinedNext: (a) => `${a} が次のレースに参加`,
  lapOf: (a, b) => `${a}／${b}周`, champion: '優勝', leader: '首位',
  push: (a) => `${a} を押す`, pushed: 'もう押しました', right: '予想的中！', streak: (n) => `予想的中！${n}連勝`,
  wrong: (a, r) => `応援した ${a} は${r}位`, again: 'もう一回', copy: '結果をコピー', copied: 'コピーしました', noCopy: 'コピーできません',
  share: 'ビー玉レースの結果：',
  names: ['タピオカ', '肉団子', 'タロ', '白玉', 'いも玉', 'つみれ', '落花生', 'ぶどう', '黄身', '梅', 'グミ', 'ライチ'],
};

const ko: Strings = {
  back: '게임 로비로 돌아가기', lobby: '로비', done: '완주', laps: '바퀴', last: '지난 바퀴', sec: '초', panel: '기계 조작',
  count: '구슬 수', minus: '구슬 하나 빼기', plus: '구슬 하나 넣기', random: '무작위', camera: '카메라',
  orbit: '회전', follow: '추적', director: '중계', free: '자유', race: '구슬 레이스', speed: '속도 바꾸기', hide: '숨기기',
  play: '계속', pause: '일시정지', soundOn: '소리 켜기', soundOff: '음소거', hidden: '조작판을 숨겼습니다. H 키나 화면을 누르면 돌아옵니다',
  balls: (n) => `${n}개`, max: (n) => `최대 ${n}개입니다`,
  noWebgl: '이 브라우저에서 WebGL을 시작할 수 없습니다. 업데이트하거나 하드웨어 가속을 켠 뒤 다시 시도하세요.',
  title: '누가 이길까?',
  hint: '응원할 구슬을 고르세요. 경기 중 한 번 밀어 줄 수 있습니다. 뒤처진 구슬일수록 지름길을 잘 타서 끝까지 역전이 가능합니다.',
  lapCount: '바퀴 수', laps2: '2바퀴, 약 2분 반', laps3: '3바퀴, 약 4분', rename: '이름 바꾸기', nameHint: '한 줄에 하나씩, 2~12개',
  chat: '채팅 시청자 참가', channel: 'Twitch 채널 이름', connect: '연결',
  badChannel: '채널 이름이 올바르지 않습니다. 영문, 숫자, 밑줄로 3~25자를 입력하세요.',
  chatHint: '시청자는 !join으로 참가하고 경기 중 !boost로 가속합니다. 채팅을 읽기만 하며 로그인은 필요 없습니다.',
  online: (c) => `${c}에 연결됐습니다. !join을 입력하면 명단에 나타납니다.`, connecting: (c) => `${c}에 연결 중…`,
  offline: '연결이 끊겼습니다. 다시 시도 중…', kickHint: '이름을 누르면 그 시청자를 뺍니다. 이 페이지가 열려 있는 동안 다시 참가할 수 없습니다.', kick: (n) => `${n} 빼기`,
  start: '경기 시작', startWith: (n) => `${n} 응원하고 시작`, sandbox: '기계로 돌아가기', quit: '경기 나가기', toDirector: '중계 화면',
  startsIn: (n) => `${n}초 뒤 시작`, go: '출발!', goal: '결승',
  lead: (a, b) => `${a}, ${b} 제치고 선두!`, climb: (a, r) => `${a}, 단숨에 ${r}위로`,
  lastLap: (a) => `마지막 바퀴! 선두 ${a}`, boosted: (a) => `${a}, 힘껏 밀렸다!`,
  wins: (a) => `${a} 우승!`, place: (a, r) => `${a} ${r}위`, joinedNext: (a) => `${a}, 다음 경기 참가`,
  lapOf: (a, b) => `${a}/${b}바퀴`, champion: '우승', leader: '선두',
  push: (a) => `${a} 밀기`, pushed: '이미 밀었습니다', right: '맞혔습니다!', streak: (n) => `맞혔습니다! ${n}연속`,
  wrong: (a, r) => `응원한 ${a}: ${r}위`, again: '한 번 더', copy: '결과 복사', copied: '복사됨', noCopy: '복사할 수 없습니다',
  share: '구슬 레이스 결과: ',
  names: ['타피오카', '미트볼', '토란', '찹쌀떡', '고구마볼', '어묵볼', '땅콩', '용안', '노른자', '매실', '젤리', '리치'],
};

export const STRINGS = { 'zh-TW': zh, en, ja, ko } as const;
export type MarbleLocale = keyof typeof STRINGS;

function fromBrowser(): MarbleLocale {
  const lang = navigator.language.toLowerCase();
  return lang.startsWith('zh') ? 'zh-TW' : lang.startsWith('ja') ? 'ja' : lang.startsWith('ko') ? 'ko' : 'en';
}
function resolve(): MarbleLocale {
  let saved: string | null = null;
  try {
    // 沿用大廳選的語言
    saved = localStorage.getItem('pawty_portal_locale');
  } catch {
    // 讀不到儲存空間時改看瀏覽器語言
  }
  const want = new URLSearchParams(location.search).get('lang') ?? saved ?? fromBrowser();
  return want in STRINGS ? (want as MarbleLocale) : 'zh-TW';
}
export const locale: MarbleLocale = typeof window === 'undefined' ? 'zh-TW' : resolve();
export const S: Strings = STRINGS[locale];
