export type PortalLocale = 'zh-TW' | 'en' | 'ja' | 'ko';

/**
 * Card sizing metadata retained for catalog compatibility.
 * Playable showcase renders in kumao.app's clean 6-column poster grid;
 * coming-soon showcase renders in a neat 3-column shelf underneath.
 */
export type PortalGameSize = 'feature' | 'half' | 'third' | 'quarter' | 'wide';

interface PortalGameBase {
  id: string;
  size: PortalGameSize;
  /** Relative path from site root, resolved with import.meta.env.BASE_URL */
  coverImage: string;
  copy: Record<PortalLocale, { title: string; description: string }>;
}

export interface PortalPlayableGame extends PortalGameBase {
  status: 'playable';
  /** Relative path from site root, resolved with import.meta.env.BASE_URL */
  route: string;
  /** Optional portrait artwork */
  coverImageTall?: string;
  /** Optional localStorage personal best key */
  bestStorageKey?: string;
  scoreUnit?: 'twd' | 'bites' | 'seconds' | 'levels' | 'points';
  copy: Record<
    PortalLocale,
    {
      title: string;
      description: string;
      playLabel: string;
      howToLabel: string;
      howToSteps: readonly string[];
      tip: string;
    }
  >;
}

/**
 * Coming-soon entries are display-only: no route, no play button, no stats.
 * They must never render as links, so keyboard and screen-reader users can tell them apart.
 */
export interface PortalComingSoonGame extends PortalGameBase {
  status: 'coming-soon';
}

export type PortalGameEntry = PortalPlayableGame | PortalComingSoonGame;

/**
 * Handcrafted indie game catalog for 直播小遊戲 (Stream Playbox).
 * Modeled after kumao.app: concrete, warm, funny copy — zero AI hype!
 */
export const PORTAL_GAMES: readonly PortalGameEntry[] = [
  {
    id: 'bubble-rush',
    status: 'playable',
    size: 'half',
    route: 'games/bubble-rush/',
    coverImage: 'portal/thumb-bubble.jpg',
    bestStorageKey: 'pawty_best_bubble',
    scoreUnit: 'levels',
    copy: {
      'zh-TW': {
        title: '啵啵快手機',
        description:
          '亮哪顆按哪顆！十顆矽膠泡泡、七種玩法，每一關燈型都重新洗牌。每次進場都換一間房子和一台新配色的機器，老厝、和室、太空艙、鬼屋都有。想放空也能切紓壓模式，或讓它自己一直玩。',
        playLabel: '用瀏覽器玩',
        howToLabel: '玩法說明',
        howToSteps: [
          '時間條歸零前，把亮著的泡泡全部按掉；手機直接點，鍵盤用 W E R／A S D F／Z X C 對應十顆泡泡。',
          '有 ✕ 的是地雷不要按，有兩個點的要按兩次，記憶燈會先亮再熄，憑印象按。',
          '挑戰模式有三顆心，每十關一個魔王，打贏補回一顆。',
        ],
        tip: '連擊 15、35、70 下分別是 2、3、5 倍分數，寧可慢一點也不要按錯！',
      },
      en: {
        title: 'Pop Rush',
        description:
          'If it lights up, pop it! Ten squishy bubbles, seven level types, and a freshly shuffled pattern every level. Every visit opens in a different house with a new machine in new colours. Play it, chill with it, or let it play itself.',
        playLabel: 'Play Now',
        howToLabel: 'How to Play',
        howToSteps: [
          'Pop every lit bubble before the bar runs out. Tap, or use W E R / A S D F / Z X C for the ten bubbles.',
          'Never pop an ✕. Two dots means pop it twice. Memory lights go dark first, so press from memory.',
          'Challenge mode gives you three hearts, with a boss every ten levels that restores one.',
        ],
        tip: 'Combos of 15, 35, and 70 multiply points by 2, 3, and 5. Clean beats fast!',
      },
      ja: {
        title: 'ぷちぷちラッシュ',
        description:
          '光ったら押す！10個のぷにぷにバブルと7種類の遊び方。毎レベル配置がシャッフルされ、遊ぶたびに違う家と新しい色のマシンが登場します。のんびりモードや自動プレイも。',
        playLabel: 'ブラウザで遊ぶ',
        howToLabel: '遊び方',
        howToSteps: [
          'タイムバーがなくなる前に、光ったバブルを全部押します。タップ、または W E R／A S D F／Z X C キーで操作。',
          '✕ は押さないこと。点が2つなら2回押し。記憶ライトは消えてから思い出して押します。',
          'チャレンジはハート3つ。10レベルごとのボスに勝つと1つ回復します。',
        ],
        tip: '15・35・70コンボで得点が2・3・5倍。速さより正確さが大事！',
      },
      ko: {
        title: '뽁뽁 러시',
        description:
          '불이 켜지면 눌러요! 말랑한 버블 10개와 7가지 방식, 매 단계 새로 섞이는 패턴. 들어올 때마다 다른 집과 새로운 색의 기계가 나옵니다. 힐링 모드와 자동 플레이도 있어요.',
        playLabel: '브라우저로 플레이',
        howToLabel: '플레이 방법',
        howToSteps: [
          '시간 막대가 끝나기 전에 켜진 버블을 모두 누르세요. 터치하거나 W E R / A S D F / Z X C 키를 사용합니다.',
          '✕ 표시는 누르면 안 됩니다. 점 두 개는 두 번, 기억 불빛은 꺼진 뒤 외워서 누르세요.',
          '도전 모드는 하트 3개, 10단계마다 나오는 보스를 이기면 하나 회복합니다.',
        ],
        tip: '15·35·70 콤보에서 점수가 2·3·5배! 빠르기보다 정확하게 누르세요.',
      },
    },
  },
  {
    id: 'spin-arena',
    status: 'playable',
    size: 'half',
    route: 'games/spin-arena/',
    coverImage: 'portal/thumb-spin.jpg',
    copy: {
      'zh-TW': {
        title: '陀螺擂台',
        description:
          '廟口銅盤上，兩顆陀螺只能留一顆！拉繩抓準亮區發射，走位衝撞、放必殺，把對手撞停、撞出場、或直接撞碎。可以打電腦，也能兩個人同機對戰。',
        playLabel: '用瀏覽器玩',
        howToLabel: '玩法說明',
        howToSteps: [
          '按住空白鍵（手機按住畫面）拉繩，指針到亮區放手，陀螺轉得最久。',
          '方向鍵／WASD 或拖曳走位，空白鍵衝刺。主動撞上去的一方占便宜，但會耗轉速。',
          '氣條滿了按 E 放必殺。對手蓄力時衝刺撞他，可以打斷！三戰兩勝。',
        ],
        tip: '三門擂台的閘門 8 秒後才打開。先搶中間，等鑼一響再把對手往缺口撞！場上的道具滾過去就吃得到，陀螺頭上還能掛自己的小頭貼。',
      },
      en: {
        title: 'Last Top Spinning',
        description:
          'Two tops drop into a temple gong and only one stays up! Rip the cord in the bright zone, then ram, dodge and unleash your special to stall, shove out or smash your rival. Play the CPU or a friend on the same device.',
        playLabel: 'Play Now',
        howToLabel: 'How to Play',
        howToSteps: [
          'Hold Space (or hold the screen) to pull the cord. Let go in the bright zone for the longest spin.',
          'Steer with arrows / WASD or by dragging, and dash with Space. Ramming first hits harder but costs spin.',
          'Press E when the gauge is full. Dash into a charging rival to break their special. Best of three!',
        ],
        tip: 'At Three Gates the exits only open after 8 seconds. Take the middle, wait for the gong, then shove! Roll over items to use them, and pin your own picture above your top.',
      },
      ja: {
        title: 'けんかゴマ土俵',
        description:
          '銅鑼の上で二つのコマがぶつかり合う！光る所で紐を離して放ち、体当たりと必殺技で相手を止める、落とす、砕く。CPU戦も、一台でのふたり対戦もできます。',
        playLabel: 'ブラウザで遊ぶ',
        howToLabel: '遊び方',
        howToSteps: [
          'スペース長押し（スマホは画面長押し）で紐を引き、光る所で離すと一番長く回ります。',
          '矢印・WASD・ドラッグで移動、スペースでダッシュ。先にぶつけた方が有利ですが回転を使います。',
          'ゲージが満タンならEで必殺技。ため中の相手はダッシュで崩せます。二本先取！',
        ],
        tip: '三門の台は8秒たつと門が開きます。真ん中を取って、銅鑼が鳴ったら押し出そう！アイテムは上を通れば使え、コマの上に自分のアイコンも出せます。',
      },
      ko: {
        title: '팽이 한판',
        description:
          '징 위에서 두 팽이가 맞붙고 하나만 남는다! 밝은 곳에서 줄을 놓아 발사하고, 들이받고 필살기를 써서 상대를 멈추거나 밀어내거나 부숴 보세요. CPU전도, 한 기기 2인 대결도 됩니다.',
        playLabel: '브라우저로 플레이',
        howToLabel: '플레이 방법',
        howToSteps: [
          '스페이스(또는 화면)를 길게 눌러 줄을 당기고 밝은 곳에서 놓으면 가장 오래 돕니다.',
          '방향키·WASD·드래그로 이동, 스페이스로 돌진. 먼저 받는 쪽이 유리하지만 회전을 씁니다.',
          '게이지가 차면 E로 필살기! 기 모으는 상대는 돌진으로 끊을 수 있어요. 3판 2선승.',
        ],
        tip: '세 문 경기장은 8초 뒤에 문이 열립니다. 가운데를 지키다 징이 울리면 밀어내세요! 아이템은 지나가면 쓸 수 있고, 팽이 위에 내 사진도 달 수 있어요.',
      },
    },
  },
  {
    id: 'mrt-dash',
    status: 'playable',
    size: 'half',
    route: 'games/mrt-dash/',
    coverImage: 'portal/thumb-mrt.jpg',
    bestStorageKey: 'pawty_best_mrt',
    scoreUnit: 'seconds',
    copy: {
      'zh-TW': {
        title: '搶上捷運',
        description:
          '早八尖峰車門一開，上班族、巨型後背包、29 吋行李箱與低頭暴衝族一湧而出！左右閃避、被推就猛按往前擠，擋路的還能直接按空白鍵「👊 揍飛」開出一條血路！',
        playLabel: '用瀏覽器玩',
        howToLabel: '玩法說明',
        howToSteps: [
          '點「衝進月台」開戰，用方向鍵／WASD 或直接拖曳畫面左右閃開湧下車的人潮。',
          '按空白鍵（或點右下角「👊 揍人」）揮出重拳直接把擋路人潮揍飛上天！一次扁飛 2 人以上冷卻減半！',
          '29 吋巨無霸行李箱重達兩拳才打飛；被擠出底部黃線外即結束，結算還會公開處刑元兇！',
        ],
        tip: '大行李箱第一拳會先震退暈眩、補第二拳直接全壘打轟飛，抓準時機清場超紓壓！',
      },
      en: {
        title: 'MRT Rush',
        description:
          'Morning rush hour doors fly open and waves of commuters, giant backpacks, 29-inch suitcases, and phone-staring sprinters pour out! Weave past the crowd and push upstream before you get shoved over the yellow line.',
        playLabel: 'Play Now',
        howToLabel: 'How to Play',
        howToSteps: [
          'Move left & right with Arrow keys / WASD—or drag anywhere on screen—to dodge surging commuters.',
          'Heavy suitcases and backpacks physically shove you backward; hold Up (or drag up) to fight upstream!',
          'Get pushed past the yellow platform edge and you miss the train—complete with a spotlight on the exact culprit who bumped you off!',
        ],
        tip: 'Never face-tank a rolling suitcase—slip through the gaps to unlock legendary Taipei rush-hour ranks!',
      },
      ja: {
        title: 'ギリギリ乗車ダッシュ',
        description:
          '朝のラッシュでドアが開いた瞬間、降りてくるサラリーマンや巨大リュック、スーツケースの波が押し寄せる！左右によけて前へ押し返し、黄色い線の外へ押し出されずに耐え抜け！',
        playLabel: 'ブラウザで遊ぶ',
        howToLabel: '遊び方',
        howToSteps: [
          '矢印キー・WASD（または画面ドラッグ）で左右によけながら押し寄せる人波をかわします。',
          '大荷物にぶつかると後ろへ押し戻されます。↑キー（または上ドラッグ）で前へ押し返そう！',
          '手前の黄色い線から落ちたら乗り遅れ確定。リザルトではあなたを押し出した張本人が公開されます！',
        ],
        tip: '大型スーツケースは押し出し力最強！隙間を見つけてすり抜け、伝説の通勤マスターを目指そう。',
      },
      ko: {
        title: '지하철 막차 돌진',
        description:
          '출근길 문이 열리자마자 쏟아져 나오는 직장인, 거대 백팩, 29인치 캐리어와 폰 보며 돌진하는 인파! 좌우로 피하고 밀리면 앞으로 버텨 노란 안전선 밖으로 쫓겨나지 마세요!',
        playLabel: '브라우저로 플레이',
        howToLabel: '플레이 방법',
        howToSteps: [
          '방향키·WASD 또는 화면 드래그로 쏟아져 나오는 하차 인파를 좌우로 피하세요.',
          '큰 가방이나 캐리어에 부딪히면 뒤로 밀려납니다. ↑ 키(또는 위로 드래그)로 다시 앞으로 밀고 올라가세요!',
          '아래쪽 노란 안전선 밖으로 밀려나면 열차를 놓칩니다. 결과 화면에서 당신을 밀어낸 범인도 공개돼요!',
        ],
        tip: '거대 캐리어는 밀어내는 힘이 엄청나니 정면 승부 대신 빈틈을 파고들어 전설의 출근왕 칭호에 도전하세요!',
      },
    },
  },
  {
    id: 'pawty-crasher',
    status: 'playable',
    size: 'feature',
    route: 'games/pawty-crasher/',
    coverImage: 'portal/thumb-pawty.jpg',
    bestStorageKey: 'pawty_best_cat',
    scoreUnit: 'twd',
    copy: {
      'zh-TW': {
        title: '喵的破壞王',
        description:
          '趁主人盯著螢幕，把桌上的馬克杯、筆電跟限定公仔一個個推下去。主人有預兆時立刻放手裝乖舔爪；被抓現行就會被抱起來猛吸貓肚。',
        playLabel: '用瀏覽器玩',
        howToLabel: '玩法說明',
        howToSteps: [
          '按住螢幕或空白鍵，伸出貓掌偷偷把桌上東西往桌緣推。',
          '推下桌後右下角會即時直擊地板碎裂現場，碎片跟咖啡漬會越積越慘烈。',
          '看到主人耳側出現黃色 « 預兆就立刻放開裝乖舔爪，撐完 60 秒就是完美犯罪。',
        ],
        tip: '開場畫面還能自由切換「男主書房／女生房間（專屬女主人）」與白天、傍晚、晚上三種時段光影！',
      },
      en: {
        title: 'Paw-ty Crasher',
        description:
          'Knock mugs, laptops, and rare figures off the desk while your human stares at the screen. Let go the second they twitch to lick your paw innocently—or get scooped up for belly huffing.',
        playLabel: 'Play Now',
        howToLabel: 'How to Play',
        howToSteps: [
          'Hold the screen or Spacebar to sneakily push desk items toward the edge.',
          'Watch the live bottom-right Floor Cam as ceramic shatters, coffee splashes, and wreckage piles up.',
          'Release the moment yellow « warning chevrons appear beside your human—survive 60 seconds for a Perfect Crime.',
        ],
        tip: 'Switch between Studio Room & Girls Room (with its own female owner) across Day, Sunset, and Night!',
      },
      ja: {
        title: 'ニャン破壊王',
        description:
          '飼い主が画面を見ている隙に、マグカップやノートPC、限定フィギュアを机から落としていきます。振り向く気配がしたらすぐ離して知らんぷり。現行犯だと全力もふもふの刑です。',
        playLabel: 'ブラウザで遊ぶ',
        howToLabel: '遊び方',
        howToSteps: [
          '画面長押し、またはスペースキーで机の物を端へそっと押します。',
          '落ちた瞬間は右下の床カメラで粉砕＆コーヒー飛び散りを中継します。',
          '飼い主の耳元に黄色い « マークが出たらすぐ離して毛づくろい。60秒逃げ切れば完全犯罪です。',
        ],
        tip: '書斎・マイルーム（女性飼い主）と、昼・夕方・夜の時間帯も切り替えられます。',
      },
      ko: {
        title: '냥이 파괴왕',
        description:
          '집사가 화면에 집중한 틈을 타 책상 위 머그컵, 노트북, 한정 피규어를 하나씩 밀어 떨어뜨리세요. 뒤돌아볼 낌새가 보이면 즉시 손을 떼고 얌전히 발을 핥으세요. 들키면 배 냄새 맡기 형벌입니다.',
        playLabel: '브라우저로 플레이',
        howToLabel: '플레이 방법',
        howToSteps: [
          '화면이나 스페이스바를 길게 눌러 책상 위 물건을 가장자리로 몰래 미세요.',
          '떨어지는 순간 우측 하단 바닥 카메라가 깨지는 현장과 커피 자국을 실시간 중계합니다.',
          '집사 귀 옆에 노란 « 신호가 뜨면 바로 손을 떼고 시치미 떼기! 60초 버티면 완전범죄입니다.',
        ],
        tip: '시작 화면에서 남자 서재 / 여자 방(전용 여자 집사)과 낮·노을·밤 시간대도 바꿀 수 있어요!',
      },
    },
  },
  {
    id: 'serpent-apex',
    status: 'playable',
    size: 'half',
    route: 'serpent-apex/',
    coverImage: 'portal/thumb-serpent.jpg',
    copy: {
      'zh-TW': {
        title: '雙人 3D 貪食蛇',
        description:
          '支援 1P 對戰電腦（簡單／中等／困難 AI）與 2P 同螢幕 90 秒搶分對決！每人每局有 1 次「⚔ 刀光」王牌，開啟後可直接斬斷對手尾巴爆成高分球逆轉翻盤！',
        playLabel: '用瀏覽器玩',
        howToLabel: '玩法說明',
        howToSteps: [
          '可自由選擇「1P 單人」、「1P vs 電腦（簡單／中等／困難）」或「2P 同螢幕對戰」，90 秒分數高者勝出。',
          '玩家一：WASD（單人／打電腦也可用方向鍵）轉向、Shift 加速、E 鍵開啟「⚔ 刀光」（每局 1 次，持續 3.5 秒）。',
          '雙人對戰玩家二：方向鍵轉向、空白鍵加速、/（或 Enter）開啟「⚔ 刀光」；開刀光衝向對手身體即可斬斷尾巴爆出高分球反超！',
        ],
        tip: '困難 AI 會主動搶高分稜鏡球並找機會開刀光腰斬你，雙刀光正面相撞還會觸發「雙刀互拼」彈開抵消！',
      },
      en: {
        title: 'SERPENT // APEX',
        description:
          'Battle an AI bot (Easy / Medium / Hard) or a friend in a 90-second 3D score duel! Each side gets 1 Energy Blade per match to slice their rival’s tail short into bonus orbs for a comeback!',
        playLabel: 'Play Now',
        howToLabel: 'How to Play',
        howToSteps: [
          'Choose 1P Solo, 1P vs AI (Easy / Medium / Hard), or 2P Local Duel—highest score after 90s wins.',
          'Player 1: WASD (or Arrow Keys in Solo/vs-AI) to steer, Shift to boost, E for ⚔ Energy Blade (1 charge, 3.5s).',
          'Player 2 (2P Duel): Arrow Keys to steer, Spacebar to boost, / (or Enter) for ⚔ Energy Blade—slice your rival’s tail to steal high-value orbs!',
        ],
        tip: 'Hard AI actively races for Prism orbs and hunts your tail with its Energy Blade—clash blades head-on to parry!',
      },
      ja: {
        title: 'SERPENT // APEX',
        description:
          '1人対CPU（かんたん／ふつう／むずかしい）も2人対戦も遊べる90秒3Dスコア対決！1試合1回の「⚔ ブレード」で相手の尻尾を斬り落とし、高得点オーブに変えて大逆転しよう。',
        playLabel: 'ブラウザで遊ぶ',
        howToLabel: '遊び方',
        howToSteps: [
          '「1P」「1P vs CPU（かんたん／ふつう／むずかしい）」「2P対戦」から選んで90秒バトル！',
          '1P：WASD（対CPUでは矢印キーも可）で移動、Shiftで加速、Eで「⚔ ブレード」発動（1回・3.5秒）。',
          '2P対戦時：矢印キー移動、スペース加速、/（または Enter）でブレード発動！相手の体を斬って逆転を狙おう。',
        ],
        tip: '「むずかしい」CPUは高得点オーブを狙い、隙を見てブレードで斬りかかってきます！正面衝突でつば迫り合いも発生。',
      },
      ko: {
        title: '2인 3D 스네이크',
        description:
          '컴퓨터 AI 대전(쉬움·보통·어려움)과 2인 로컬 90초 점수 대결 모두 지원! 판당 1회 「⚔ 검광」으로 상대 꼬리를 잘라 고득점 구슬로 바꾸고 짜릿하게 역전하세요.',
        playLabel: '브라우저로 플레이',
        howToLabel: '플레이 방법',
        howToSteps: [
          '1P 솔로, 1P vs 컴퓨터(쉬움·보통·어려움), 2P 대결 중 선택해 90초 점수 대결을 펼칩니다.',
          '1P: WASD(솔로·AI전은 방향키 가능) 이동, Shift 가속, E 키로 「⚔ 검광」 발동 (판당 1회·3.5초).',
          '2P 대결: 방향키 이동, 스페이스바 가속, / (또는 Enter)로 검광 발동! 상대 몸통을 베어 구슬을 쓸어 담으세요.',
        ],
        tip: '어려움 AI는 고득점 구슬을 노리고 검광으로 역전을 시도합니다. 양쪽 검광 정면 충돌로 맞받아칠 수도 있어요!',
      },
    },
  },
  {
    id: 'snack-sneak',
    status: 'playable',
    size: 'half',
    route: 'games/snack-sneak/',
    coverImage: 'portal/thumb-snack.jpg',
    bestStorageKey: 'pawty_best_snack',
    scoreUnit: 'bites',
    copy: {
      'zh-TW': {
        title: '上課偷吃零食',
        description:
          '趁老師轉身寫黑板趕快偷吃軟糖、餅乾跟洋芋片。咬得太大聲會把老師提前引回頭，滿嘴鼓得像倉鼠卻被點名朗讀就完蛋了。',
        playLabel: '用瀏覽器玩',
        howToLabel: '玩法說明',
        howToSteps: [
          '按住螢幕或空白鍵大口偷吃，越酥脆的洋芋片咀嚼噪音升得越快。',
          '在老師粉筆停下來、或噪音條爆表之前立刻放手，假裝認真抄筆記。',
          '安全撐到下課鐘響就成功收進抽屜！',
        ],
        tip: '洋芋片跟限定海苔脆片雖然很香，但記得點放偷咬才不會把噪音條拉爆！',
      },
      en: {
        title: 'Snack Sneak',
        description:
          'Sneak gummies, cookies, and extra-crunchy chips while the teacher writes on the chalkboard. Crunch too loud and they spin around early—getting called on with hamster cheeks is game over.',
        playLabel: 'Play Now',
        howToLabel: 'How to Play',
        howToSteps: [
          'Hold the screen or Spacebar to munch—crunchier snacks spike the noise bar faster.',
          'Release before the chalk stops or the noise meter maxes out to look studious.',
          'Make it to the school bell to stash the bag cleanly.',
        ],
        tip: 'Tap in short bursts on potato chips so the crunch noise cools down in time!',
      },
      ja: {
        title: '授業中こっそりおやつ',
        description:
          '先生が黒板を書いている隙にグミやポテチをこっそり完食します。パリパリ音が大きすぎると先生が急に振り返り、ほっぺパンパンのまま音読に指名されます。',
        playLabel: 'ブラウザで遊ぶ',
        howToLabel: '遊び方',
        howToSteps: [
          '画面長押し、またはスペースキーでこっそり食べます（咀嚼音ゲージに注意）。',
          'チョークの音が止まるか、ゲージがいっぱいになる前に離してノートをとるフリ。',
          'チャイムが鳴るまでバレなければクリアです。',
        ],
        tip: 'ポテチや限定のりチップスは音が大きいので、小刻みに食べるのがコツです。',
      },
      ko: {
        title: '수업시간 몰래 과자먹기',
        description:
          '선생님이 칠판에 글씨를 쓰는 틈을 타 젤리, 쿠키, 바삭한 감자칩을 몰래 먹으세요. 바삭거리는 소리가 너무 크면 선생님이 먼저 뒤돌아봅니다. 볼이 빵빵한 채로 발표 걸리면 끝장입니다.',
        playLabel: '브라우저로 플레이',
        howToLabel: '플레이 방법',
        howToSteps: [
          '화면이나 스페이스바를 누르면 몰래 먹습니다. 바삭한 과자일수록 소음 게이지가 빨리 오릅니다.',
          '분필 소리가 멈추거나 소음 게이지가 터지기 전에 손을 떼고 필기하는 척하세요.',
          '수업 끝나는 종이 울릴 때까지 버티면 완벽하게 성공!',
        ],
        tip: '감자칩은 소리가 크니까 짧게 끊어서 야금야금 먹는 게 핵심입니다!',
      },
    },
  },
  {
    id: 'cat-bank',
    status: 'playable',
    size: 'half',
    route: 'games/cat-bank/',
    coverImage: 'portal/thumb-catbank.jpg',
    bestStorageKey: 'catbank_best',
    scoreUnit: 'points',
    copy: {
      'zh-TW': {
        title: '貓貓存錢屋',
        description:
          '餵一枚硬幣，貓掌就伸出來拖進屋。貪心餵兩枚分數加倍，但一定卡在門口，要抓準門打開的瞬間戳進去，慢了就夾到手！也可以放著讓貓自己一直吃。',
        playLabel: '用瀏覽器玩',
        howToLabel: '玩法說明',
        howToSteps: [
          '按「60 秒貪心挑戰」開始，直接點桌上的硬幣餵貓；粉紅幸運幣值 20 分。',
          '選「貪心 2 枚」分數加倍但會卡住，等門打開、按鈕變綠再戳。',
          '連續餵不被夾到，倍率最高 ×5；夾到手會斷連擊、扣 2 秒。',
        ],
        tip: '直播當背景時，網址後面加上 ?clean=1 就會隱藏所有按鈕。',
      },
      en: {
        title: 'Kitty Coin Bank',
        description:
          'Feed a coin and a paw drags it inside. Get greedy with two and the score doubles, but they always jam: poke them through while the doors are open or get your finger pinched. Or just let the cat eat all day.',
        playLabel: 'Play Now',
        howToLabel: 'How to Play',
        howToSteps: [
          'Hit the 60-second challenge, then tap coins on the table to feed the cat. The pink lucky coin is worth 20.',
          'Going greedy with two coins doubles the points but jams the door. Poke when the button turns green.',
          'Keep feeding without a pinch to reach ×5. A pinch breaks your streak and costs 2 seconds.',
        ],
        tip: 'Streaming it as a background? Add ?clean=1 to the URL to hide every button.',
      },
      ja: {
        title: 'にゃんこ貯金ハウス',
        description:
          'コインをあげると猫の手が引きずり込みます。欲張って2枚あげると得点は2倍、でも必ず詰まります。扉が開いた瞬間に押し込まないと指を挟まれます！放置して眺めるだけでもOK。',
        playLabel: 'ブラウザで遊ぶ',
        howToLabel: '遊び方',
        howToSteps: [
          '「60 秒貪心挑戰」で開始。机のコインを直接タップして猫にあげます。ピンクのラッキーコインは20点。',
          '「貪心 2 枚」は得点2倍ですが必ず詰まります。ボタンが緑になったら押し込みましょう。',
          '挟まれずに続けると倍率は最大×5。挟まれると連続が途切れ、2秒減ります。',
        ],
        tip: '配信の背景に使うときは、URLの末尾に ?clean=1 を付けるとボタンが全部消えます。',
      },
      ko: {
        title: '냥이 저금통 하우스',
        description:
          '동전을 주면 고양이 발이 끌고 들어갑니다. 욕심내서 두 개를 주면 점수는 두 배지만 반드시 걸려요. 문이 열린 순간 밀어 넣지 않으면 손가락이 끼입니다! 그냥 켜 두고 구경해도 좋아요.',
        playLabel: '브라우저로 플레이',
        howToLabel: '플레이 방법',
        howToSteps: [
          '「60 秒貪心挑戰」을 눌러 시작하고 책상 위 동전을 직접 눌러 먹이세요. 분홍 행운 동전은 20점입니다.',
          '「貪心 2 枚」는 점수가 두 배지만 문에 걸립니다. 버튼이 초록색이 되면 찌르세요.',
          '끼이지 않고 계속 먹이면 최대 ×5배. 끼이면 연속이 끊기고 2초가 줄어듭니다.',
        ],
        tip: '방송 배경으로 쓸 때는 주소 끝에 ?clean=1 을 붙이면 버튼이 모두 사라집니다.',
      },
    },
  },
  {
    id: 'ring-sort',
    status: 'playable',
    size: 'half',
    route: 'games/ring-sort/',
    coverImage: 'portal/thumb-ring.jpg',
    bestStorageKey: 'pawty_best_ring',
    scoreUnit: 'levels',
    copy: {
      'zh-TW': {
        title: '疊環大師',
        description:
          '把混在一起的彩色木環一顆顆分色疊好，叩、叩、叩超紓壓！每關配色、環形、燈光都隨機洗牌而且保證有解，還能讓 AI 自動播放，當直播待機畫面掛整晚。',
        playLabel: '用瀏覽器玩',
        howToLabel: '玩法說明',
        howToSteps: [
          '點一根桿拿起最上面的同色木環，再點另一根桿放下；鍵盤也能直接按桿子號碼。',
          '只能放到空桿，或最上面是同色、而且還有空位的桿。',
          '每種顏色各疊滿一整根就過關，卡住時可以復原、看提示，或加一根桿。',
        ],
        tip: '直播時讓聊天室喊「2 到 5」，你照著按數字鍵就好；網址加上 ?auto=1&ui=0 就是純淨的自動播放背景。',
      },
      en: {
        title: 'Ring Stack Master',
        description:
          'Sort glossy wooden rings onto pegs, one satisfying clack at a time. Every level reshuffles colours, ring shapes, and lighting, and is always solvable. Or let the AI play all night as your stream’s idle screen.',
        playLabel: 'Play Now',
        howToLabel: 'How to Play',
        howToSteps: [
          'Tap a peg to lift its top matching rings, then tap another peg to drop them. Number keys work too.',
          'Rings only go on an empty peg, or on the same colour with room to spare.',
          'Fill one whole peg per colour to clear the level. Stuck? Undo, take a hint, or add a peg.',
        ],
        tip: 'Let chat call out “2 to 5” and just press the numbers. Add ?auto=1&ui=0 to the URL for a clean auto-play background.',
      },
      ja: {
        title: 'リング積みマスター',
        description:
          'ツヤツヤの木のリングを色ごとに積み分ける、コツコツ音が気持ちいいパズル。色・形・照明は毎回ランダムで、必ず解けます。AIの自動プレイを配信の待機画面にするのもおすすめ。',
        playLabel: 'ブラウザで遊ぶ',
        howToLabel: '遊び方',
        howToSteps: [
          '棒をタップして一番上の同色リングを持ち上げ、別の棒をタップして置きます。数字キーでも操作できます。',
          '置けるのは空の棒か、一番上が同じ色で空きのある棒だけです。',
          '各色を1本ずつ満杯にすればクリア。詰まったら「元に戻す」「ヒント」「棒を追加」を使いましょう。',
        ],
        tip: '配信ではコメントに「2から5」と指示してもらい、数字キーを押すだけ。URLに ?auto=1&ui=0 を付けると自動プレイ背景になります。',
      },
      ko: {
        title: '링 쌓기 마스터',
        description:
          '반짝이는 나무 링을 색깔별로 나눠 쌓는, 딸깍 소리가 기분 좋은 퍼즐! 색상·모양·조명이 매번 무작위로 바뀌고 반드시 풀 수 있어요. AI 자동 플레이를 방송 대기 화면으로 틀어 둘 수도 있습니다.',
        playLabel: '브라우저로 플레이',
        howToLabel: '플레이 방법',
        howToSteps: [
          '기둥을 눌러 맨 위의 같은 색 링을 들고, 다른 기둥을 눌러 내려놓으세요. 숫자 키로도 됩니다.',
          '빈 기둥이나, 맨 위가 같은 색이고 자리가 남은 기둥에만 놓을 수 있어요.',
          '색마다 기둥 하나를 가득 채우면 클리어. 막히면 되돌리기, 힌트, 기둥 추가를 쓰세요.',
        ],
        tip: '방송에서 채팅으로 “2에서 5”라고 받아 숫자 키만 누르세요. 주소에 ?auto=1&ui=0을 붙이면 깔끔한 자동 플레이 배경이 됩니다.',
      },
    },
  },
  {
    id: 'stair-drop',
    status: 'playable',
    size: 'half',
    route: 'games/stair-drop/',
    coverImage: 'portal/thumb-stair-drop.jpg',
    copy: {
      'zh-TW': {
        title: '垃圾車等等我',
        description:
          '垃圾車的音樂響了！提著一大包垃圾，從老公寓一路往下跳，穿過夜市、百貨公司和停車場。太慢會被鐵捲門夾到，太快會掉進垃圾車。',
        playLabel: '用瀏覽器玩',
        howToLabel: '玩法說明',
        howToSteps: [
          '用 ← → 或 A D 左右移動；手機按住畫面左邊或右邊。走出平台邊緣就會往下掉。',
          '別被上方鐵捲門追上，也別掉出畫面底部。尖刺和鐵捲門各扣一格體力，珍奶可以補一格。',
          '連續快速下樓、貼著尖刺落下、一口氣跳好幾層都有加分。',
          '想兩個人一起玩就選「雙人對戰」：1P 用 A D，2P 用 ← →；手機左半邊歸 1P、右半邊歸 2P。先出局的人輸，可以推人和踩頭。',
        ],
        tip: '落下時看腳下的影子，就知道會踩到哪裡。',
      },
      en: {
        title: 'Wait Up, Trash Truck!',
        description:
          'The trash truck is playing its song! Grab your bag and drop floor by floor through an old apartment, a night market, a department store, and a garage. Too slow and the shutter bites. Too fast and you land in the truck.',
        playLabel: 'Play Now',
        howToLabel: 'How to Play',
        howToSteps: [
          'Move with ← → or A D. On a phone, hold the left or right side. Walk off an edge to drop.',
          'Stay below the shutter and above the truck. Spikes and the shutter cost one heart each. Bubble tea gives one back.',
          'Quick streaks, near misses with spikes, and long drops earn bonus points.',
          'For two players, choose 2 players. 1P uses A D and 2P uses ← →. On a phone, 1P takes the left half and 2P the right. First one out loses, and you can shove or stomp each other.',
        ],
        tip: 'Watch your shadow while falling. It shows where you will land.',
      },
      ja: {
        title: '待って！ゴミ収集車',
        description:
          '収集車のあの曲が聞こえた！ゴミ袋を持って、古いアパートから夜市、デパート、駐車場へと飛び降りよう。遅いとシャッターに挟まれ、速すぎると収集車に落ちてしまう。',
        playLabel: 'ブラウザで遊ぶ',
        howToLabel: '遊び方',
        howToSteps: [
          '← → または A D で移動。スマホは画面の左右を押します。足場の端から出ると下へ落ちます。',
          '上のシャッターに追いつかれず、下にも落ちないように。トゲとシャッターで体力が1減り、タピオカで1回復します。',
          '素早い連続降り、トゲのギリギリ通過、一気に何階も降りるとボーナス。',
          '2人で遊ぶなら「2人対戦」。1Pは A D、2Pは ← →。スマホは左半分が1P、右半分が2Pです。先に脱落したら負けで、押したり踏んだりできます。',
        ],
        tip: '落ちるときは足元の影を見よう。着地する場所がわかります。',
      },
      ko: {
        title: '쓰레기차야 기다려!',
        description:
          '쓰레기차 노래가 들려요! 쓰레기봉투를 들고 오래된 아파트에서 야시장, 백화점, 주차장까지 뛰어내리세요. 느리면 셔터에 끼이고, 너무 빠르면 쓰레기차에 빠져요.',
        playLabel: '브라우저로 플레이',
        howToLabel: '플레이 방법',
        howToSteps: [
          '← → 또는 A D로 이동해요. 휴대폰은 화면 왼쪽이나 오른쪽을 누르세요. 발판 끝을 벗어나면 떨어져요.',
          '위쪽 셔터에 따라잡히거나 화면 아래로 빠지면 안 돼요. 가시와 셔터는 체력을 1칸 깎고, 버블티는 1칸 채워 줘요.',
          '빠른 연속 하강, 가시 스치기, 한 번에 여러 층 내려가기는 보너스 점수예요.',
          '둘이서 하려면 ‘2인 대전’을 고르세요. 1P는 A D, 2P는 ← →예요. 휴대폰은 왼쪽 절반이 1P, 오른쪽 절반이 2P예요. 먼저 탈락하면 지고, 서로 밀거나 밟을 수 있어요.',
        ],
        tip: '떨어질 때 발밑 그림자를 보면 어디에 착지할지 알 수 있어요.',
      },
    },
  },
  {
    id: 'marble-loop',
    status: 'playable',
    size: 'half',
    route: 'games/marble-loop/',
    coverImage: 'portal/thumb-marble.jpg',
    copy: {
      'zh-TW': {
        title: '木軌彈珠沙盒',
        description:
          '一台停不下來的胡桃木彈珠機。搖臂把鋼珠一階階舉上去，再讓它滾過漏斗碗、螺旋塔和蛇形槽，每一圈都有點不一樣。',
        playLabel: '用瀏覽器看',
        howToLabel: '玩法說明',
        howToSteps: [
          '打開就會自己一直跑，拖曳可以轉視角，滾輪或雙指可以縮放。',
          '點一下大漏斗碗（或按＋）就會從空中投入一顆鋼珠，最多 14 顆。',
          '「亂數」越高，每圈的速度、路線和碰撞差異越大；「跟拍」會追著一顆鋼珠走。',
        ],
        tip: '直播當背景：網址後面加上 ?clean=1 就會隱藏所有按鈕，平常按 H 也可以。',
      },
      en: {
        title: 'Marble Loop',
        description:
          'A walnut marble machine that never stops. Rocker arms lift steel balls step by step, then they roll through a funnel, spiral towers, and a winding groove. No two laps match.',
        playLabel: 'Watch Now',
        howToLabel: 'How to Play',
        howToSteps: [
          'It runs by itself. Drag to look around; scroll or pinch to zoom.',
          'Tap the big funnel (or press +) to drop in another marble, up to 14.',
          'Raise the randomness slider for more varied speeds, routes, and collisions, or use the follow camera to chase one marble.',
        ],
        tip: 'For a stream background, add ?clean=1 to the URL to hide all controls. The H key does the same.',
      },
      ja: {
        title: '木のビー玉マシン',
        description:
          '止まらないウォールナットのビー玉マシン。アームが鉄球を一段ずつ持ち上げ、じょうご皿、らせん塔、くねくね溝を転がり落ちます。毎周ちょっとずつ違います。',
        playLabel: 'ブラウザで見る',
        howToLabel: '遊び方',
        howToSteps: [
          '開くだけでずっと動きます。ドラッグで視点を回転、ホイールやピンチで拡大縮小。',
          '大きなじょうご皿をタップ（または＋）すると、鉄球を最大14個まで追加できます。',
          '「亂數」（ランダム度）を上げると速さ・ルート・衝突の差が大きくなり、「跟拍」（追尾）で1個を追いかけます。',
        ],
        tip: '配信の背景には、URLの末尾に ?clean=1 を付けるとボタンが消えます。Hキーでも切り替えられます。',
      },
      ko: {
        title: '나무 구슬 머신',
        description:
          '멈추지 않는 호두나무 구슬 머신. 팔이 쇠구슬을 한 단씩 들어 올리면 깔때기, 나선 탑, 구불구불한 홈을 따라 굴러 내려옵니다. 매 바퀴가 조금씩 달라요.',
        playLabel: '브라우저로 보기',
        howToLabel: '플레이 방법',
        howToSteps: [
          '열어 두면 계속 움직입니다. 드래그로 시점을 돌리고 휠이나 두 손가락으로 확대하세요.',
          '큰 깔때기를 누르거나 + 버튼을 누르면 구슬을 최대 14개까지 넣을 수 있습니다.',
          '「亂數」(무작위) 값을 올리면 속도, 경로, 충돌이 더 다양해지고, 「跟拍」(추적)은 구슬 하나를 따라갑니다.',
        ],
        tip: '방송 배경으로 쓸 때는 주소 끝에 ?clean=1 을 붙이면 버튼이 사라집니다. H 키로도 전환됩니다.',
      },
    },
  },
  {
    id: 'off-time',
    status: 'coming-soon',
    size: 'third',
    coverImage: 'portal/coming/offwork.svg',
    copy: {
      'zh-TW': {
        title: '準時下班',
        description: '17:59 前躲開老闆的視線，偷偷溜出辦公室。',
      },
      en: {
        title: 'On Time Out',
        description: 'Dodge the boss’s glare and sneak out before the clock hits six.',
      },
      ja: {
        title: '定時退社',
        description: '上司の視線をかわして、18時前にこっそり退社しよう。',
      },
      ko: {
        title: '칼퇴 대작전',
        description: '17:59 전에 팀장님 시선을 피해 몰래 사무실을 탈출하세요.',
      },
    },
  },
  {
    id: 'battery-one',
    status: 'coming-soon',
    size: 'third',
    coverImage: 'portal/coming/battery.svg',
    copy: {
      'zh-TW': {
        title: '電量 1%',
        description: '只剩 1% 電，要在城市裡找到充電座，每個動作都會扣電。',
      },
      en: {
        title: 'Battery at 1%',
        description: 'One percent left. Find a charger across the city before your phone goes dark.',
      },
      ja: {
        title: 'バッテリー残り1%',
        description: '残りわずか1%。街中の充電スポットを探し出せ。',
      },
      ko: {
        title: '배터리 1%',
        description: '남은 배터리는 단 1%. 움직일 때마다 닳기 전에 콘센트를 찾으세요.',
      },
    },
  },
  {
    id: 'melt-run',
    status: 'coming-soon',
    size: 'third',
    coverImage: 'portal/coming/icecream.svg',
    copy: {
      'zh-TW': {
        title: '融化冰淇淋',
        description: '走回家的路上，不讓甜筒滴到地上。',
      },
      en: {
        title: 'Melt Run',
        description: 'Walk home without letting your cone drip a single drop.',
      },
      ja: {
        title: '溶けちゃう前に',
        description: '帰り道、ソフトクリームを一滴も垂らさずに帰ろう。',
      },
      ko: {
        title: '녹기 전에 집으로',
        description: '집에 가는 길, 아이스크림이 한 방울도 떨어지지 않게 지켜내세요.',
      },
    },
  },
  {
    id: 'three-minute-noodles',
    status: 'coming-soon',
    size: 'quarter',
    coverImage: 'portal/coming/noodle.svg',
    copy: {
      'zh-TW': {
        title: '泡麵三分鐘',
        description: '不准看時鐘，憑感覺在剛好三分鐘時掀蓋。',
      },
      en: {
        title: 'Three-Minute Noodles',
        description: 'No clock allowed. Lift the lid at exactly three minutes.',
      },
      ja: {
        title: '3分ラーメン',
        description: '時計なしで、ちょうど3分でフタを開けよう。',
      },
      ko: {
        title: '컵라면 3분 감각',
        description: '시계 금지! 오직 감으로 정확히 3분이 되었을 때 뚜껑을 여세요.',
      },
    },
  },
  {
    id: 'five-more-minutes',
    status: 'coming-soon',
    size: 'quarter',
    coverImage: 'portal/coming/snooze.svg',
    copy: {
      'zh-TW': {
        title: '再睡五分鐘',
        description: '一直按貪睡鍵，賭自己不會遲到。',
      },
      en: {
        title: 'Five More Minutes',
        description: 'Keep smacking snooze and bet you won’t be late.',
      },
      ja: {
        title: 'あと5分だけ',
        description: 'スヌーズを押し続けて、遅刻しないか賭けよう。',
      },
      ko: {
        title: '5분만 더',
        description: '알람 다시 울림을 계속 누르며 지각하지 않길 도박하세요.',
      },
    },
  },
  {
    id: 'left-on-read',
    status: 'coming-soon',
    size: 'quarter',
    coverImage: 'portal/coming/readnoreply.svg',
    copy: {
      'zh-TW': {
        title: '已讀不回',
        description: '在對方的「輸入中…」消失之前，選對那一句回覆。',
      },
      en: {
        title: 'Left on Read',
        description: 'Pick the perfect reply before the typing dots vanish.',
      },
      ja: {
        title: '既読スルー',
        description: '「入力中…」が消える前に、ベストな返信を選ぼう。',
      },
      ko: {
        title: '읽씹 위기',
        description: '상대의 “입력 중…”이 사라지기 전에 완벽한 답장을 고르세요.',
      },
    },
  },
  {
    id: 'one-bar-left',
    status: 'coming-soon',
    size: 'quarter',
    coverImage: 'portal/coming/signal.svg',
    copy: {
      'zh-TW': {
        title: '訊號剩一格',
        description: '把手機舉在唯一有訊號的角落，等影片上傳到 100%。',
      },
      en: {
        title: 'One Bar Left',
        description: 'Hold your phone at the only spot with signal until the upload hits 100%.',
      },
      ja: {
        title: '電波1本',
        description: '電波の入る場所で、動画のアップロードが100%になるまで耐えよう。',
      },
      ko: {
        title: '안테나 한 칸',
        description: '신호가 잡히는 유일한 구석에 폰을 들고 업로드 100%까지 버티세요.',
      },
    },
  },
  {
    id: 'door-dash',
    status: 'coming-soon',
    size: 'wide',
    coverImage: 'portal/coming/elevator.svg',
    copy: {
      'zh-TW': {
        title: '電梯關門衝刺',
        description: '衝向正在關門的電梯，趕在門縫合上前擠進去。',
      },
      en: {
        title: 'Door Dash',
        description: 'Sprint at the closing elevator and squeeze in before the doors meet.',
      },
      ja: {
        title: 'ドア閉まる前に',
        description: '閉まりかけのエレベーターへダッシュ！ドアが閉まる前に滑り込め。',
      },
      ko: {
        title: '엘리베이터 문틈 질주',
        description: '닫히는 엘리베이터를 향해 전력 질주해 문이 닫히기 전에 쏙 들어가세요.',
      },
    },
  },
  {
    id: 'price-tag-peel',
    status: 'coming-soon',
    size: 'wide',
    coverImage: 'portal/coming/pricetag.svg',
    copy: {
      'zh-TW': {
        title: '撕價格標籤',
        description: '一次撕乾淨，不留一點殘膠。',
      },
      en: {
        title: 'Price Tag Peel',
        description: 'Peel the price tag in one clean tear, leaving zero residue.',
      },
      ja: {
        title: '値札はがし',
        description: '一気に剥がして、のりを残さず完璧に。',
      },
      ko: {
        title: '가격표 한 방에 떼기',
        description: '끈끈이 한 점 남기지 않고 한 번에 깔끔하게 떼어내세요.',
      },
    },
  },
];
