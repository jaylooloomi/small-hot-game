import { Locale } from '../i18n/locales';

export type GameStatus = 'live' | 'beta' | 'coming_soon';

export interface PortalGameEntry {
  id: string;
  number: string;
  status: GameStatus;
  featured?: boolean;
  /** Relative path from site root (e.g. 'games/pawty-crasher/'), resolved with BASE_URL */
  route: string | null;
  coverImage: string;
  secondaryImage?: string;
  accentHex: string;
  techTags: readonly string[];
  /** localStorage personal best key if available */
  bestStorageKey?: string;
  scoreUnit?: 'twd' | 'bites';
  copy: Record<
    Locale,
    {
      title: string;
      tagline: string;
      description: string;
      badge: string;
      cta: string;
      highlights: readonly string[];
    }
  >;
}

/**
 * Single source of truth for the Multi-Game Studio Portal (kumao.app style).
 * Adding a completely different new game = create `games/<id>/index.html` + add one entry here!
 */
export const PORTAL_GAMES: readonly PortalGameEntry[] = [
  {
    id: 'pawty-crasher',
    number: '#01',
    status: 'live',
    featured: true,
    route: 'games/pawty-crasher/',
    coverImage: 'portal/pawty-cover.jpg',
    secondaryImage: 'portal/pawty-girls-cover.jpg',
    accentHex: '#f58642',
    techTags: ['Three.js 3D', 'Rapier 3D', '60s Arcade'],
    bestStorageKey: 'pawty_best_cat',
    scoreUnit: 'twd',
    copy: {
      'zh-TW': {
        title: '喵的破壞王',
        tagline: '按住偷推、放開裝乖！60 秒你能拆掉多少錢？',
        description:
          '化身寫實短毛橘貓，趁主人專心工作時把馬克杯、筆電、限定公仔通通推下桌！搭配即時 3D 地板破碎特寫、3 種 2-Bone IK 嚕貓懲罰、以及男主書房／女生房間（專屬女主人）6 種時段光影。',
        badge: '🔥 熱門主打',
        cta: '立即開玩',
        highlights: ['即時 3D 地板破碎特寫', '3 種被抓嚕貓互動', '男主書房 × 女生房間'],
      },
      en: {
        title: 'Paw-ty Crasher',
        tagline: 'Hold to knock things off. Release to act innocent!',
        description:
          'Play as a mischievous 3D orange tabby knocking mugs, laptops, and rare collectibles off the desk while your human is distracted. Features live 3D Floor Crash-Cam shattering, 2-Bone IK aggressive petting punishment, and Studio / Girls Room themes.',
        badge: '🔥 FEATURED',
        cta: 'Play Now',
        highlights: ['Live 3D Floor Crash-Cam', '2-Bone IK Petting', 'Studio & Girls Room'],
      },
      ja: {
        title: 'ニャン破壊王',
        tagline: '長押しでコッソリ押す、離して知らんぷり！',
        description:
          'リアル3D茶トラ猫になって、飼い主の隙にマグカップやノートPCを机から落としまくれ！床の粉砕ワイプ演出、2-Bone IKもふもふお仕置き、書斎＆マイルーム（女性飼い主）切替まで完全搭載。',
        badge: '🔥 イチオシ',
        cta: '今すぐ遊ぶ',
        highlights: ['床の粉砕3Dワイプ', '全力もふもふお仕置き', '書斎＆マイルーム'],
      },
    },
  },
  {
    id: 'snack-sneak',
    number: '#02',
    status: 'live',
    route: 'games/snack-sneak/',
    coverImage: 'portal/snack-cover.svg',
    accentHex: '#2dd4bf',
    techTags: ['Stealth', 'Noise Meter', '60s Arcade'],
    bestStorageKey: 'pawty_best_snack',
    scoreUnit: 'bites',
    copy: {
      'zh-TW': {
        title: '上課偷吃零食',
        tagline: '趁老師寫黑板咔滋偷吃，小心咀嚼噪音爆表！',
        description:
          '《別回頭！》系列第二作！抓緊老師轉身寫板書的瞬間大口偷吃軟糖、餅乾與超酥脆洋芋片，咬太大聲會把老師提前引回頭，被抓包可是會被沒收自肥的！',
        badge: '✨ 系列 #02',
        cta: '進入教室',
        highlights: ['即時咀嚼噪音條', '老師粉筆停筆預兆', '多種爆笑抓包結局'],
      },
      en: {
        title: 'Snack Sneak',
        tagline: 'Munch snacks behind the teacher — watch the crunch meter!',
        description:
          "Entry #02 in the Don't Look Back arcade series! Sneak gummies, cookies, and extra-crunchy chips while the teacher writes on the chalkboard—get too loud and you'll trigger an early turn!",
        badge: '✨ SERIES #02',
        cta: 'Enter Class',
        highlights: ['Live Crunch Noise Bar', 'Chalk-Stop Tells', 'Comedy Busted Endings'],
      },
      ja: {
        title: '授業中こっそりおやつ',
        tagline: '黒板を書いてる隙にパクッ！咀嚼音に要注意！',
        description:
          '『振り向くな！』シリーズ第2弾！先生が黒板に向かっている間にグミやポテチをこっそり完食しよう。パリパリ音が大きすぎると先生が急に振り返るぞ！',
        badge: '✨ 第2弾',
        cta: '教室へ行く',
        highlights: ['リアルタイム咀嚼ゲージ', 'チョーク停止予兆', '爆笑バレ演出'],
      },
    },
  },
  {
    id: 'next-arcade-lab',
    number: '#03',
    status: 'coming_soon',
    route: null,
    coverImage: 'portal/next-game-teaser.svg',
    accentHex: '#38bdf8',
    techTags: ['Independent Engine', 'WebGL / 2D', 'In Lab'],
    copy: {
      'zh-TW': {
        title: '下一款爆紅小遊戲',
        tagline: '獨立玩法引擎已就緒，隨時擴充全新類型！',
        description:
          '本網站已升級為多頁獨立打包架構：新遊戲不限於單一玩法，可自由採用 2D Canvas、3D 物理或即時對戰，首頁零負擔秒開並獨立分享專屬網址。',
        badge: '🧪 實驗室開發中',
        cta: '敬請期待',
        highlights: ['完全獨立遊戲引擎', '專屬獨立分享網址', '首頁零負擔秒開'],
      },
      en: {
        title: 'Next Viral Mini-Game',
        tagline: 'Multi-game MPA architecture ready for brand-new genres!',
        description:
          'Powered by an independent multi-page bundle architecture: future titles can use any engine (2D Canvas, 3D Physics, or Realtime Versus) with zero landing-page bloat and dedicated share URLs.',
        badge: '🧪 IN THE LAB',
        cta: 'Coming Soon',
        highlights: ['Any Engine Supported', 'Dedicated Game URLs', 'Instant Landing Load'],
      },
      ja: {
        title: '次期バイラル新作',
        tagline: 'マルチゲーム構成で完全新作ジャンルを随時追加！',
        description:
          'マルチページ独立バンドル設計に対応済み。2D・3D物理・オンライン対戦など異なるゲームエンジンを自由に搭載でき、トップページは常に超高速ロードを維持します。',
        badge: '🧪 開発ラボ',
        cta: '近日公開',
        highlights: ['自由なエンジン選定', '専用URL＆OGP', 'トップ超高速表示'],
      },
    },
  },
];
