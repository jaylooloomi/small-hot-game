import { Locale } from '../i18n/locales';

export interface PortalGameEntry {
  id: string;
  featured?: boolean;
  /** Relative path from site root, resolved with import.meta.env.BASE_URL */
  route: string;
  coverImage: string;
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
 * Handcrafted indie game catalog for 直播小遊戲 (Stream Playbox).
 * Keep copy warm, concrete, and genuinely funny — zero AI hype or tech buzzwords!
 */
export const PORTAL_GAMES: readonly PortalGameEntry[] = [
  {
    id: 'pawty-crasher',
    featured: true,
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
    route: 'serpent-apex/',
    coverImage: 'portal/serpent-cover.svg',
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
    route: 'games/snack-sneak/',
    coverImage: 'portal/snack-cover.svg',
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
];
