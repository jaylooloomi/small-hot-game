import { Locale } from '../i18n/locales';

/**
 * Card sizing on the portal grid. Desktop uses a 12-column grid, tablet a 2-column grid,
 * and mobile a single column. Every size is chosen so that rows always fill up.
 */
export type PortalGameSize = 'feature' | 'half' | 'third' | 'quarter' | 'wide';

interface PortalGameBase {
  id: string;
  size: PortalGameSize;
  /** Relative path from site root, resolved with import.meta.env.BASE_URL */
  coverImage: string;
  copy: Record<Locale, { title: string; description: string }>;
}

export interface PortalPlayableGame extends PortalGameBase {
  status: 'playable';
  /** Relative path from site root, resolved with import.meta.env.BASE_URL */
  route: string;
  /** Portrait artwork for the desktop side-by-side card, where the 16:10 cover would leave empty bands */
  coverImageTall?: string;
  /** Optional localStorage personal best key */
  bestStorageKey?: string;
  scoreUnit?: 'twd' | 'bites';
  copy: Record<
    Locale,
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
 * Keep copy warm, concrete, and genuinely funny — zero AI hype or tech buzzwords!
 */
export const PORTAL_GAMES: readonly PortalGameEntry[] = [
  {
    id: 'pawty-crasher',
    status: 'playable',
    size: 'feature',
    route: 'games/pawty-crasher/',
    coverImage: 'portal/pawty-cover.jpg',
    bestStorageKey: 'pawty_best_cat',
    scoreUnit: 'twd',
    copy: {
      'zh-TW': {
        title: '喵的破壞王',
        description:
          '趁主人專心盯著螢幕，把桌上的馬克杯、筆電跟限定公仔一個個推下去。主人耳邊出現預兆時立刻放手裝乖舔爪；被抓現行就會被抱起來猛吸貓肚。',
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
          'Knock mugs, laptops, and rare figures off the desk while your human stares at the screen. Let go the second they twitch to lick your paw innocently—or get scooped up for aggressive belly huffing.',
        playLabel: 'Play in Browser',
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
    },
  },
  {
    id: 'serpent-apex',
    status: 'playable',
    size: 'half',
    route: 'serpent-apex/',
    coverImage: 'portal/serpent-cover.svg',
    coverImageTall: 'portal/serpent-cover-tall.svg',
    copy: {
      'zh-TW': {
        title: '雙人 3D 貪食蛇',
        description:
          '兩條 3D 貪食蛇在同一張競技場搶食、加速卡位。90 秒內分數高的贏，撞到會扣分，身體散成食物讓對手搶。',
        playLabel: '用瀏覽器玩',
        howToLabel: '玩法說明',
        howToSteps: [
          '進場按空白鍵就開始雙人對戰，一局 90 秒。',
          '玩家一使用 WASD 轉向、左 Shift 加速衝刺。',
          '玩家二使用方向鍵轉向、空白鍵加速，把對手逼到撞牆再搶他掉的食物。',
        ],
        tip: '需要電腦鍵盤，兩個人共用一台就能玩！',
      },
      en: {
        title: 'SERPENT // APEX',
        description:
          'Two 3D serpents race, boost, and cut each other off in the same arena. Highest score after 90 seconds wins. Crash and you lose points, scattering food for your rival to grab.',
        playLabel: 'Play in Browser',
        howToLabel: 'How to Play',
        howToSteps: [
          'Press Space on the title screen to start a 90-second duel.',
          'Player 1 steers with WASD and boosts with Left Shift.',
          'Player 2 steers with Arrow Keys and boosts with Spacebar.',
        ],
        tip: 'Best played side-by-side on one desktop keyboard for live stream duels!',
      },
      ja: {
        title: 'SERPENT // APEX',
        description:
          '2匹の3Dスネークが同じアリーナでエサを奪い合い、ブーストで進路をふさぐ2人対戦ゲーム。90秒でスコアが高いほうが勝ち。ぶつかると減点され、体がエサになって散らばります。',
        playLabel: 'ブラウザで遊ぶ',
        howToLabel: '遊び方',
        howToSteps: [
          'タイトルでスペースキーを押すと、90秒の対戦がスタート。',
          '1Pは WASD で移動、左 Shift でブースト加速します。',
          '2Pは 矢印キー で移動、スペースキー で加速します。',
        ],
        tip: 'PCキーボード1台での2人対戦・配信企画におすすめです。',
      },
    },
  },
  {
    id: 'snack-sneak',
    status: 'playable',
    size: 'half',
    route: 'games/snack-sneak/',
    coverImage: 'portal/snack-cover.svg',
    coverImageTall: 'portal/snack-cover-tall.svg',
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
        playLabel: 'Play in Browser',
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
    },
  },
];
