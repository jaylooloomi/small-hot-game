export type Locale = 'zh-TW' | 'en' | 'ja';

export type SkinId = 'cat' | 'snack';

export interface EndingCopy {
  emoji: string;
  title: string;
  desc: string;
  badge: string;
}

export interface SkinLocaleCopy {
  seriesTag: string;
  title: string;
  subtitle: string;
  quickHook: string;
  howToHold: string;
  howToRelease: string;
  startButton: string;
  scoreLabel: string;
  nextLabel: string;
  triggerBarLabel?: string;
  itemsUnit: (n: number) => string;
  phaseSprint: string;
  warnDefault: string;
  tellLabels: Record<string, string>;
  fakeoutText: string;
  lookText: string;
  hintHold: string;
  hintActing: string;
  hintInnocent: string;
  closeCall: string;
  perfectBonusTag: string;
  rareTag: string;
  jackpotTag: string;
  escapeTitle: string;
  escapeDesc: string;
  escapeBadge: string;
  caughtHeader: string;
  endingProgress: (found: number, total: number) => string;
  newEndingTag: string;
  receiptTitle: string;
  totalScoreLabel: string;
  itemsCountLabel: (n: number) => string;
  closeCallsLabel: (n: number) => string;
  percentileText: (pct: number) => string;
  /** Shown instead of the percentile until the skin has real data (personal best only). */
  personalBestText: (bestText: string) => string;
  /** Share-copy phrase: real percentile when available, otherwise the personal best. */
  shareProof: (pct: number | null, bestText: string) => string;
  countryAvgLabel: string;
  playAgain: string;
  saveCard: string;
  copyShare: string;
  copiedToast: string;
  cardSavedToast: string;
  noItemsText: string;
  bestLabel: string;
  switchSkinLabel: string;
  shareTemplate: (scoreText: string, count: number, proof: string, escaped: boolean) => string;
  items: Record<string, string>;
  endings: Record<string, EndingCopy>;
  titles: Array<{ minScore: number; label: string }>;
}

export const LOCALES: Record<Locale, Record<SkinId, SkinLocaleCopy>> = {
  'zh-TW': {
    cat: {
      seriesTag: '別回頭！系列 #01',
      title: '喵的破壞王',
      subtitle: '你是貓！趁主人滑手機，把桌上東西通通推下去。',
      quickHook: '按住＝推　放開＝裝乖',
      howToHold: '按住螢幕 / 空白鍵：伸爪偷推',
      howToRelease: '主人有預兆時放開：瞬間裝乖',
      startButton: '開始搗蛋！',
      scoreLabel: '造成損失',
      nextLabel: '下一件',
      itemsUnit: (n) => `${n} 件`,
      phaseSprint: '🔥 最後衝刺！',
      warnDefault: '⚠️ 主人要回頭了！',
      tellLabels: {
        ear_twitch: '⚠️ 主人耳朵動了！「咦？」',
        phone_down: '⚠️ 主人放下手機！「叩」',
        stretch: '⚠️ 主人伸懶腰！「嗯～～」',
        sneeze: '⚠️ 主人要打噴嚏！「哈…哈…」',
        phone_ring: '⚠️ 手機響了！注意！',
        double_check: '⚠️ 殺回馬槍！「嗯？」',
      },
      fakeoutText: '😅 虛驚一場…',
      lookText: '👀 盯著你！快裝乖！',
      hintHold: '按住螢幕或空白鍵 🐾 推下去！',
      hintActing: '🐾 偷推中… 快掉下去了！',
      hintInnocent: '😇 裝乖中… 不是我幹的',
      closeCall: '⚡ 千鈞一髮！',
      perfectBonusTag: '完美犯罪 ×1.5',
      rareTag: '高價物',
      jackpotTag: '稀有大獎',
      escapeTitle: '60 秒完美犯罪！',
      escapeDesc: '屋內一片狼藉，你蜷著裝睡，主人以為是地震跑去查新聞！',
      escapeBadge: '🏆 完美犯罪 ×1.5',
      caughtHeader: '抓包現行！',
      endingProgress: (found, total) => `結局 ${found} / ${total}`,
      newEndingTag: 'NEW',
      receiptTitle: '損害賠償帳單',
      totalScoreLabel: '造成損失',
      itemsCountLabel: (n) => `打破 ${n} 個物品`,
      closeCallsLabel: (n) => `千鈞一髮 ${n} 次`,
      percentileText: (pct) => `🌍 贏過 ${pct}% 的貓！`,
      personalBestText: (best) => `🏆 個人最佳 ${best}`,
      shareProof: (pct, best) => (pct === null ? `個人最佳 ${best}` : `贏過 ${pct}% 的貓`),
      countryAvgLabel: '各地貓平均',
      playAgain: '再來一次',
      saveCard: '下載戰績圖',
      copyShare: '一鍵分享',
      copiedToast: '已複製戰績文案！快去貼給朋友看',
      cardSavedToast: '已下載 9:16 戰績圖！',
      noItemsText: '還沒推掉任何東西就露餡了…',
      bestLabel: '最高紀錄',
      switchSkinLabel: '切換試玩：上課偷吃（換皮範例）',
      shareTemplate: (scoreText, count, proof, escaped) =>
        escaped
          ? `我造成 ${scoreText} 損失（打破 ${count} 個物品）還沒被抓，完美犯罪😼 ${proof}，你呢？`
          : `我造成 ${scoreText} 損失（打破 ${count} 個物品），最後被主人抓包了😼 ${proof}，你家貓能拆多少？`,
      items: {
        eraser: '橡皮擦',
        pen: '原子筆',
        mug: '馬克杯',
        succulent: '盆栽',
        remote: '遙控器',
        gamepad: '遊戲手把',
        vase: '花瓶',
        glasses: '眼鏡',
        phone: '主人的手機',
        laptop: '主人的筆電',
        figure: '限定公仔',
      },
      endings: {
        caught_red_pawed: {
          emoji: '🙀',
          title: '現行犯！被主人抱起來',
          desc: '主人把你整個抱起來四腳懸空，你一臉無辜裝作什麼都不知道。',
          badge: '結局 #1 現行犯',
        },
        viral_star: {
          emoji: '📱',
          title: '網紅出道！',
          desc: '主人默默拿出手機錄影，你的犯案現場立刻獲得十萬個讚。',
          badge: '結局 #2 網紅出道',
        },
        empty_desk: {
          emoji: '📦',
          title: '堅壁清野！',
          desc: '主人面無表情把桌上所有東西全收進櫃子，只剩你對著空桌發呆。',
          badge: '結局 #3 堅壁清野',
        },
        balcony_timeout: {
          emoji: '🌇',
          title: '陽台反省中！',
          desc: '你被請到陽台冷靜，只好隔著玻璃窗瞪著屋內的主人。',
          badge: '結局 #4 陽台反省',
        },
        revenge_can: {
          emoji: '🥫',
          title: '以牙還牙！',
          desc: '主人直盯著你，慢慢把你最愛的鮪魚罐罐推下桌…',
          badge: '結局 #5 以牙還牙',
        },
        secret_cat: {
          emoji: '🐱',
          title: '真相大白！（極稀有）',
          desc: '主人緩緩轉過身——原來主人其實也是一隻貓！？',
          badge: '結局 #6 極稀有真相',
        },
      },
      titles: [
        { minScore: 100000, label: '傳說級災厄' },
        { minScore: 50000, label: '喵的破壞王' },
        { minScore: 20000, label: '拆家專家' },
        { minScore: 5000, label: '小搗蛋' },
        { minScore: 0, label: '乖巧小喵' },
      ],
    },

    snack: {
      seriesTag: '別回頭！系列 #02（換皮驗證）',
      title: '上課偷吃零食',
      subtitle: '趁老師轉身寫黑板偷吃零食！咬太大聲會引老師提早回頭。',
      quickHook: '按住＝偷吃　放開＝裝抄筆記',
      howToHold: '按住螢幕 / 空白鍵：大口偷吃（注意咀嚼噪音條！）',
      howToRelease: '老師停筆或噪音爆表前放開：坐正抄筆記',
      startButton: '開始偷吃！',
      scoreLabel: '已偷吃',
      nextLabel: '下一口',
      triggerBarLabel: '🔊 咀嚼噪音',
      itemsUnit: (n) => `${n} 片`,
      phaseSprint: '🔥 下課前最後 20 秒！',
      warnDefault: '⚠️ 老師粉筆停了！',
      tellLabels: {
        chalk_stop: '⚠️ 粉筆聲停了！',
        cough: '⚠️ 老師清喉嚨！「咳咳」',
        double_check: '⚠️ 老師又回頭盯！',
      },
      fakeoutText: '😅 只是擦黑板…',
      lookText: '👀 老師盯著全班！快抄筆記！',
      hintHold: '按住螢幕或空白鍵 🍪 偷吃！',
      hintActing: '🍪 咔滋咔滋偷吃中… 小聲點！',
      hintInnocent: '📝 認真抄筆記中…',
      closeCall: '⚡ 差點噎到！閃過！',
      perfectBonusTag: '下課鐘響',
      rareTag: '超酥脆',
      jackpotTag: '限定口味',
      escapeTitle: '安全撐到下課鐘響！',
      escapeDesc: '鈴聲一響你立刻把包裝袋藏進抽屜，堪稱教室潛行大師。',
      escapeBadge: '🏆 模範生（？）',
      caughtHeader: '被老師抓到了！',
      endingProgress: (found, total) => `結局 ${found} / ${total}`,
      newEndingTag: 'NEW',
      receiptTitle: '偷吃清單',
      totalScoreLabel: '總共偷吃',
      itemsCountLabel: (n) => `吃了 ${n} 份零食`,
      closeCallsLabel: (n) => `驚險閃過 ${n} 次`,
      percentileText: (pct) => `🌍 贏過 ${pct}% 的學生！`,
      personalBestText: (best) => `🏆 個人最佳 ${best}`,
      shareProof: (pct, best) => (pct === null ? `個人最佳 ${best}` : `贏過 ${pct}% 的學生`),
      countryAvgLabel: '各地學生平均',
      playAgain: '再偷吃一節',
      saveCard: '下載戰績圖',
      copyShare: '一鍵分享',
      copiedToast: '已複製戰績文案！',
      cardSavedToast: '已下載 9:16 戰績圖！',
      noItemsText: '一口都還沒吃到就被點名了…',
      bestLabel: '最高紀錄',
      switchSkinLabel: '切回第一款：喵的破壞王',
      shareTemplate: (scoreText, _count, proof, escaped) =>
        escaped
          ? `我在《上課偷吃零食》撐到下課，偷吃了 ${scoreText} 沒被抓！${proof} 🍪`
          : `我在《上課偷吃零食》偷吃了 ${scoreText} 被老師抓包！${proof} 🍪`,
      items: {
        gummy: '軟糖',
        cookie: '小餅乾',
        chips: '洋芋片',
        seaweed: '限定海苔脆片',
      },
      endings: {
        teacher_eats: {
          emoji: '🧑‍🏫',
          title: '老師沒收自己吃掉！',
          desc: '老師把你的洋芋片沒收，接著在講台上自己吃起來了。',
          badge: '結局 #1 沒收自肥',
        },
        called_on: {
          emoji: '🗣️',
          title: '滿嘴零食被點名！',
          desc: '「來，你念一下第三段！」你嘴巴鼓得像倉鼠完全發不出聲音。',
          badge: '結局 #2 公開處刑',
        },
      },
      titles: [
        { minScore: 40, label: '教室美食家' },
        { minScore: 20, label: '偷吃達人' },
        { minScore: 0, label: '新手吃貨' },
      ],
    },
  },

  en: {
    cat: {
      seriesTag: "DON'T LOOK BACK #01",
      title: 'Paw-ty Crasher',
      subtitle: 'You are a cat. Knock everything off the desk while your human scrolls!',
      quickHook: 'HOLD = Push · RELEASE = Act Cute',
      howToHold: 'HOLD screen / Space: Push item toward edge',
      howToRelease: 'RELEASE on warning: Act totally innocent',
      startButton: 'START CHAOS!',
      scoreLabel: 'DAMAGE',
      nextLabel: 'Next',
      itemsUnit: (n) => (n === 1 ? '1 item' : `${n} items`),
      phaseSprint: '🔥 FINAL SPRINT!',
      warnDefault: '⚠️ HUMAN IS TURNING!',
      tellLabels: {
        ear_twitch: '⚠️ Ear twitch! "Huh?"',
        phone_down: '⚠️ Phone put down! *clack*',
        stretch: '⚠️ Stretching! "Hmm~"',
        sneeze: '⚠️ About to sneeze! "Ah-choo..."',
        phone_ring: '⚠️ Phone buzzed! Watch out!',
        double_check: '⚠️ Double-take! "Wait..."',
      },
      fakeoutText: '😅 Fake-out! Phew...',
      lookText: '👀 EYES ON YOU! FREEZE!',
      hintHold: 'HOLD screen or Space 🐾 to push!',
      hintActing: '🐾 Pushing... almost over the edge!',
      hintInnocent: '😇 Totally innocent cat...',
      closeCall: '⚡ CLOSE CALL!',
      perfectBonusTag: 'PERFECT CRIME ×1.5',
      rareTag: 'PRICEY',
      jackpotTag: 'RARE JACKPOT',
      escapeTitle: '60s PERFECT CRIME!',
      escapeDesc: 'Total ruin everywhere. You curl up napping — your human blames an earthquake!',
      escapeBadge: '🏆 Perfect Crime ×1.5',
      caughtHeader: 'CAUGHT RED-PAWED!',
      endingProgress: (found, total) => `Endings ${found} / ${total}`,
      newEndingTag: 'NEW',
      receiptTitle: 'PROPERTY DAMAGE BILL',
      totalScoreLabel: 'TOTAL DAMAGE',
      itemsCountLabel: (n) => (n === 1 ? '1 item broken' : `${n} items broken`),
      closeCallsLabel: (n) => (n === 1 ? '1 close call' : `${n} close calls`),
      percentileText: (pct) => `🌍 Beats ${pct}% of cats worldwide!`,
      personalBestText: (best) => `🏆 Personal best ${best}`,
      shareProof: (pct, best) => (pct === null ? `Personal best ${best}` : `Beat ${pct}% of cats`),
      countryAvgLabel: 'Regional Cat Avg',
      playAgain: 'Play Again',
      saveCard: 'Save 9:16 Card',
      copyShare: 'Share Score',
      copiedToast: 'Share text copied! Go flex on your friends',
      cardSavedToast: 'Saved 9:16 damage card!',
      noItemsText: 'Busted before knocking anything off...',
      bestLabel: 'BEST',
      switchSkinLabel: 'Try Skin Swap: Snack Sneak (Demo)',
      shareTemplate: (scoreText, count, proof, escaped) =>
        escaped
          ? `I caused ${scoreText} in damage (${count} items broken) without getting caught in Paw-ty Crasher! ${proof} 😼`
          : `I caused ${scoreText} in damage (${count} items broken) before getting busted in Paw-ty Crasher! ${proof} 😼`,
      items: {
        eraser: 'Eraser',
        pen: 'Ballpoint Pen',
        mug: 'Coffee Mug',
        succulent: 'Potted Plant',
        remote: 'TV Remote',
        gamepad: 'Gamepad',
        vase: 'Porcelain Vase',
        glasses: 'Glasses',
        phone: 'Smartphone',
        laptop: "Owner's Laptop",
        figure: 'Limited Figure',
      },
      endings: {
        caught_red_pawed: {
          emoji: '🙀',
          title: 'CAUGHT RED-PAWED!',
          desc: 'Scooped up into midair with dangling paws and the most innocent face alive.',
          badge: 'Ending #1 Caught',
        },
        viral_star: {
          emoji: '📱',
          title: 'INSTANT VIRAL STAR!',
          desc: 'Your human quietly films you — your crime reel hits 100k likes.',
          badge: 'Ending #2 Viral',
        },
        empty_desk: {
          emoji: '📦',
          title: 'SCORCHED EARTH!',
          desc: 'Your human locks every single item away. Just you and an empty desk.',
          badge: 'Ending #3 Empty Desk',
        },
        balcony_timeout: {
          emoji: '🌇',
          title: 'BALCONY TIMEOUT!',
          desc: 'Banished outside, glaring furiously through the sliding glass door.',
          badge: 'Ending #4 Balcony',
        },
        revenge_can: {
          emoji: '🥫',
          title: 'TASTE OF YOUR OWN MEDICINE!',
          desc: 'Staring right at you, your human slowly pushes your tuna can off the desk...',
          badge: 'Ending #5 Payback',
        },
        secret_cat: {
          emoji: '🐱',
          title: 'THE TRUTH! (ULTRA RARE)',
          desc: 'Your human turns around... and is ALSO A CAT?!',
          badge: 'Ending #6 Ultra Rare',
        },
      },
      titles: [
        { minScore: 100000, label: 'Legendary Calamity' },
        { minScore: 50000, label: 'Paw-ty Crasher' },
        { minScore: 20000, label: 'Chaos Architect' },
        { minScore: 5000, label: 'Little Menace' },
        { minScore: 0, label: 'Good Kitty' },
      ],
    },

    snack: {
      seriesTag: "DON'T LOOK BACK #02 (SKIN SWAP)",
      title: 'Snack Sneak',
      subtitle: 'Munch snacks while the teacher writes! Crunch too loud and they turn early.',
      quickHook: 'HOLD = Munch · RELEASE = Take Notes',
      howToHold: 'HOLD screen / Space: Munch snacks (watch the noise bar!)',
      howToRelease: 'RELEASE before teacher turns: Act studious',
      startButton: 'START MUNCHING!',
      scoreLabel: 'EATEN',
      nextLabel: 'Next',
      triggerBarLabel: '🔊 Crunch Noise',
      itemsUnit: (n) => (n === 1 ? '1 bite' : `${n} bites`),
      phaseSprint: '🔥 LAST 20s BEFORE BELL!',
      warnDefault: '⚠️ CHALK STOPPED!',
      tellLabels: {
        chalk_stop: '⚠️ Chalk stopped!',
        cough: '⚠️ Teacher clears throat! *ahem*',
        double_check: '⚠️ Sudden glance back!',
      },
      fakeoutText: '😅 Just erasing the board...',
      lookText: '👀 TEACHER IS WATCHING! WRITE NOTES!',
      hintHold: 'HOLD screen or Space 🍪 to munch!',
      hintActing: '🍪 Crunch crunch... keep it quiet!',
      hintInnocent: '📝 Diligently taking notes...',
      closeCall: '⚡ CLOSE CALL!',
      perfectBonusTag: 'SAVED BY THE BELL',
      rareTag: 'CRUNCHY',
      jackpotTag: 'LIMITED FLAVOR',
      escapeTitle: 'SAVED BY THE BELL!',
      escapeDesc: 'Bell rings and the snack bag vanishes into your desk. Stealth legend.',
      escapeBadge: '🏆 Honor Student (?)',
      caughtHeader: 'BUSTED IN CLASS!',
      endingProgress: (found, total) => `Endings ${found} / ${total}`,
      newEndingTag: 'NEW',
      receiptTitle: 'SNACK LOG',
      totalScoreLabel: 'TOTAL SNACKS EATEN',
      itemsCountLabel: (n) => `${n} snacks finished`,
      closeCallsLabel: (n) => (n === 1 ? '1 close call' : `${n} close calls`),
      percentileText: (pct) => `🌍 Beats ${pct}% of students!`,
      personalBestText: (best) => `🏆 Personal best ${best}`,
      shareProof: (pct, best) => (pct === null ? `Personal best ${best}` : `Beats ${pct}% of students`),
      countryAvgLabel: 'Regional Avg',
      playAgain: 'Sneak Again',
      saveCard: 'Save 9:16 Card',
      copyShare: 'Share Score',
      copiedToast: 'Share text copied!',
      cardSavedToast: 'Saved 9:16 card!',
      noItemsText: 'Caught before finishing a single bite...',
      bestLabel: 'BEST',
      switchSkinLabel: 'Back to Game #1: Paw-ty Crasher',
      shareTemplate: (scoreText, _count, proof, escaped) =>
        escaped
          ? `I ate ${scoreText} in Snack Sneak and survived until the bell! ${proof} 🍪`
          : `I ate ${scoreText} in Snack Sneak before the teacher caught me! ${proof} 🍪`,
      items: {
        gummy: 'Gummy Bear',
        cookie: 'Mini Cookie',
        chips: 'Potato Chips',
        seaweed: 'Crispy Seaweed',
      },
      endings: {
        teacher_eats: {
          emoji: '🧑‍🏫',
          title: 'TEACHER EATS YOUR SNACKS!',
          desc: 'Confiscated on the spot—and now the teacher is snacking at the podium.',
          badge: 'Ending #1 Confiscated',
        },
        called_on: {
          emoji: '🗣️',
          title: 'CALLED ON TO READ ALOUD!',
          desc: 'Cheeks stuffed like a hamster when your name echoes across the room.',
          badge: 'Ending #2 Pop Quiz',
        },
      },
      titles: [
        { minScore: 40, label: 'Classroom Phantom' },
        { minScore: 20, label: 'Snack Ninja' },
        { minScore: 0, label: 'Rookie Muncher' },
      ],
    },
  },

  ja: {
    cat: {
      seriesTag: '振り向くな！シリーズ #01',
      title: 'ニャン破壊王',
      subtitle: '飼い主がスマホを見てる隙に、机の物を全部落とせ！',
      quickHook: '長押し＝押す　離す＝知らんぷり',
      howToHold: '長押し / スペース：そっと押す',
      howToRelease: '予兆が出たら離す：すぐ知らんぷり',
      startButton: 'いたずら開始！',
      scoreLabel: '被害総額',
      nextLabel: '次',
      itemsUnit: (n) => `${n} 個`,
      phaseSprint: '🔥 ラストスパート！',
      warnDefault: '⚠️ 飼い主が振り向く！',
      tellLabels: {
        ear_twitch: '⚠️ 耳がピクッ！「ん？」',
        phone_down: '⚠️ スマホを置いた！コツン',
        stretch: '⚠️ 背伸びしてる！「うーん」',
        sneeze: '⚠️ くしゃみ寸前！「ハッ…」',
        phone_ring: '⚠️ 着信音！気をつけて！',
        double_check: '⚠️ もう一回振り向く！「ん？」',
      },
      fakeoutText: '😅 フェイントだった…',
      lookText: '👀 見られてる！動くな！',
      hintHold: '画面長押し / スペースで 🐾 落とせ！',
      hintActing: '🐾 押し中… もうすぐ落ちる！',
      hintInnocent: '😇 ぼく何もしてませんよ？',
      closeCall: '⚡ 危機一髪！',
      perfectBonusTag: '完全犯罪 ×1.5',
      rareTag: '高額',
      jackpotTag: '超レア',
      escapeTitle: '60秒 完全犯罪！',
      escapeDesc: '部屋はめちゃくちゃ。丸まって寝たフリをしたら飼い主は地震だと思った！',
      escapeBadge: '🏆 完全犯罪 ×1.5',
      caughtHeader: '現行犯逮捕！',
      endingProgress: (found, total) => `エンディング ${found} / ${total}`,
      newEndingTag: 'NEW',
      receiptTitle: '損害賠償請求書',
      totalScoreLabel: '被害総額',
      itemsCountLabel: (n) => `落とした物 ${n} 個`,
      closeCallsLabel: (n) => `危機一髪 ${n} 回`,
      percentileText: (pct) => `🌍 世界の猫 ${pct}% 超え！`,
      personalBestText: (best) => `🏆 自己ベスト ${best}`,
      shareProof: (pct, best) => (pct === null ? `自己ベスト ${best}` : `世界の ${pct}% 超え`),
      countryAvgLabel: '各国の猫平均',
      playAgain: 'もう一回壊す',
      saveCard: '戦績画像を保存',
      copyShare: 'シェアする',
      copiedToast: '戦績テキストをコピーしました！',
      cardSavedToast: '9:16 戦績画像を保存しました！',
      noItemsText: '1個も落とす前にバレてしまった…',
      bestLabel: 'ベスト',
      switchSkinLabel: 'スキン切替テスト：授業中おやつ',
      shareTemplate: (scoreText, count, proof, escaped) =>
        escaped
          ? `『ニャン破壊王』で被害額 ${scoreText}（${count}個破壊）＆完全犯罪達成😼 ${proof}！`
          : `『ニャン破壊王』で被害額 ${scoreText}（${count}個破壊）で現行犯逮捕😼 ${proof}！`,
      items: {
        eraser: '消しゴム',
        pen: 'ボールペン',
        mug: 'マグカップ',
        succulent: '観葉植物',
        remote: 'リモコン',
        gamepad: 'コントローラー',
        vase: '花瓶',
        glasses: 'メガネ',
        phone: 'スマホ',
        laptop: '飼い主のノートPC',
        figure: '限定フィギュア',
      },
      endings: {
        caught_red_pawed: {
          emoji: '🙀',
          title: '現行犯！抱き上げられた',
          desc: '飼い主にひょいと抱き上げられ、無垢な顔でしらばっくれる猫。',
          badge: 'ED #1 現行犯',
        },
        viral_star: {
          emoji: '📱',
          title: 'バズって猫スターに！',
          desc: '飼い主が無言で撮影開始。犯行動画が10万いいね達成。',
          badge: 'ED #2 バズり猫',
        },
        empty_desk: {
          emoji: '📦',
          title: '机の上を完全撤去！',
          desc: '飼い主が全部の物を棚に片付け、空っぽの机だけが残った。',
          badge: 'ED #3 完全撤去',
        },
        balcony_timeout: {
          emoji: '🌇',
          title: 'ベランダで反省中！',
          desc: 'ベランダに出され、ガラス越しに飼い主を睨みつけている。',
          badge: 'ED #4 ベランダ反省',
        },
        revenge_can: {
          emoji: '🥫',
          title: '目には目を！',
          desc: '飼い主があなたを見ながら、お気に入りの猫缶をゆっくり机から落とした…',
          badge: 'ED #5 倍返し',
        },
        secret_cat: {
          emoji: '🐱',
          title: '衝撃の真相！（超レア）',
          desc: '振り向いた飼い主――実は飼い主も猫だった！？',
          badge: 'ED #6 超レア真相',
        },
      },
      titles: [
        { minScore: 100000, label: '伝説の厄災猫' },
        { minScore: 50000, label: 'ニャン破壊王' },
        { minScore: 20000, label: '破壊のプロ' },
        { minScore: 5000, label: 'いたずらっ子' },
        { minScore: 0, label: 'お利口さん' },
      ],
    },

    snack: {
      seriesTag: '振り向くな！シリーズ #02（スキン検証）',
      title: '授業中こっそりおやつ',
      subtitle: '先生が黒板を書いている隙にパクッ！咀嚼音が大きすぎるとバレる！',
      quickHook: '長押し＝食べる　離す＝ノートをとる',
      howToHold: '長押し / スペース：おやつを食べる（咀嚼音に注意！）',
      howToRelease: '先生が止まったら離す：真面目にノートをとる',
      startButton: 'こっそり開始！',
      scoreLabel: '食べた数',
      nextLabel: '次のおやつ',
      triggerBarLabel: '🔊 咀嚼ノイズ',
      itemsUnit: (n) => `${n} 枚`,
      phaseSprint: '🔥 チャイムまで残り20秒！',
      warnDefault: '⚠️ チョークの音が止まった！',
      tellLabels: {
        chalk_stop: '⚠️ チョークが止まった！',
        cough: '⚠️ 先生が咳払い！「ゴホン」',
        double_check: '⚠️ 抜き打ちチェック！',
      },
      fakeoutText: '😅 黒板を消しただけ…',
      lookText: '👀 先生が見てる！ノートを書いて！',
      hintHold: '長押し / スペースで 🍪 こっそり食べる！',
      hintActing: '🍪 パリパリ中… 静かに！',
      hintInnocent: '📝 真面目にノート中…',
      closeCall: '⚡ セーフ！',
      perfectBonusTag: 'チャイム回避',
      rareTag: 'パリパリ',
      jackpotTag: '限定味',
      escapeTitle: 'チャイムまで完全ステルス！',
      escapeDesc: 'チャイムと同時に袋を机へ収納。教室の隠密マスター。',
      escapeBadge: '🏆 優等生（？）',
      caughtHeader: '先生にバレた！',
      endingProgress: (found, total) => `エンディング ${found} / ${total}`,
      newEndingTag: 'NEW',
      receiptTitle: '食べたおやつ',
      totalScoreLabel: '食べた合計',
      itemsCountLabel: (n) => `${n} 個完食`,
      closeCallsLabel: (n) => `危機一髪 ${n} 回`,
      percentileText: (pct) => `🌍 世界の生徒 ${pct}% 超え！`,
      personalBestText: (best) => `🏆 自己ベスト ${best}`,
      shareProof: (pct, best) => (pct === null ? `自己ベスト ${best}` : `世界の ${pct}% 超え`),
      countryAvgLabel: '各国平均',
      playAgain: 'もう一コマ挑戦',
      saveCard: '戦績画像を保存',
      copyShare: 'シェアする',
      copiedToast: 'コピーしました！',
      cardSavedToast: '9:16 画像を保存しました！',
      noItemsText: '一口食べる前に見つかった…',
      bestLabel: 'ベスト',
      switchSkinLabel: '第1作へ戻る：ニャン破壊王',
      shareTemplate: (scoreText, _count, proof, escaped) =>
        escaped
          ? `『授業中こっそりおやつ』で ${scoreText} 完食＆完全逃走！${proof} 🍪`
          : `『授業中こっそりおやつ』で ${scoreText} 食べて先生にバレた！${proof} 🍪`,
      items: {
        gummy: 'グミ',
        cookie: 'クッキー',
        chips: 'ポテチ',
        seaweed: '限定のりチップス',
      },
      endings: {
        teacher_eats: {
          emoji: '🧑‍🏫',
          title: '先生が没収して自分で食べた！',
          desc: '没収されたポテチを、先生が教壇でポリポリ食べ始めた。',
          badge: 'ED #1 没収',
        },
        called_on: {
          emoji: '🗣️',
          title: '口いっぱいで指名された！',
          desc: '「はい、ここ読んで！」ほっぺたパンパンで声が出ない。',
          badge: 'ED #2 指名',
        },
      },
      titles: [
        { minScore: 40, label: '教室の怪盗' },
        { minScore: 20, label: '早弁マスター' },
        { minScore: 0, label: '見習い食いしん坊' },
      ],
    },
  },
};

export interface PettingPunishmentCopy {
  kicker: string;
  styles: {
    mochi_cheeks: string;
    back_ruffle: string;
    belly_huff: string;
  };
  strugglePrompt: string;
  struggleEscalated: (count: number) => string;
  meterLabel: string;
  skipLabel: string;
  ownerPops: readonly string[];
  catPops: readonly string[];
  resultSummary: (styleName: string, struggleCount: number) => string;
}

export const PETTING_PUNISHMENT_LABELS: Record<Locale, PettingPunishmentCopy> = {
  'zh-TW': {
    kicker: '懲罰時間！被主人瘋狂嚕貓',
    styles: {
      mochi_cheeks: '雙手狂揉麻糬臉',
      back_ruffle: '高速搓毛搓到炸',
      belly_huff: '抱起來猛吸貓肚',
    },
    strugglePrompt: '🐾 狂點螢幕 / 空白鍵掙扎！（越掙扎嚕越兇！）',
    struggleEscalated: (n) => `🐾 掙扎 ×${n} 失敗！主人嚕得更用力了！！`,
    meterLabel: '嚕貓力道',
    skipLabel: '看結果 ⏭',
    ownerPops: ['💖 好軟好香！', '💕 吸爆！！', '💖 揉成麻糬！', '💕 可愛死！！', '💖 懲罰嚕爆！'],
    catPops: ['💢 放開朕！！', '💢 耳朵要平了！', '🙀 生無可戀…', '💢 別揉臉！！', '💢 形象沒了！'],
    resultSummary: (styleName, n) =>
      n > 0
        ? `🐾 懲罰：${styleName}（掙扎 ${n} 次失敗 → 被嚕更兇！）`
        : `🐾 懲罰：${styleName}（全程飛機耳生無可戀）`,
  },
  en: {
    kicker: 'PUNISHMENT: AGGRESSIVE PETTING!',
    styles: {
      mochi_cheeks: 'Mochi Cheek Squish',
      back_ruffle: 'Turbo Fur Ruffle',
      belly_huff: 'Emergency Belly Huff',
    },
    strugglePrompt: '🐾 Mash Tap / Space to struggle! (Makes owner pet HARDER!)',
    struggleEscalated: (n) => `🐾 Struggled ×${n} — Backfired! Owner pets HARDER!!`,
    meterLabel: 'PET POWER',
    skipLabel: 'Results ⏭',
    ownerPops: ['💖 SO FLUFFY!', '💕 SQUISH!!', '💖 GOOD KITTY!', '💕 SNIFF!!', '💖 MOCHI FACE!'],
    catPops: ['💢 UNHAND ME!', '💢 MY EARS!!', '🙀 WHY ME…', '💢 NO SQUISH!', '💢 DIGNITY GONE!'],
    resultSummary: (styleName, n) =>
      n > 0
        ? `🐾 Punishment: ${styleName} (Struggled ${n}× — petted even harder!)`
        : `🐾 Punishment: ${styleName} (Full airplane-ears resignation)`,
  },
  ja: {
    kicker: 'お仕置き：飼い主の全力もふもふ刑！',
    styles: {
      mochi_cheeks: 'ほっぺ餅こねの刑',
      back_ruffle: '高速わしゃわしゃの刑',
      belly_huff: '抱っこでお腹猫吸いの刑',
    },
    strugglePrompt: '🐾 連打 / Spaceで抵抗！（暴れるほどもっと撫でられる！）',
    struggleEscalated: (n) => `🐾 抵抗 ×${n} 失敗！飼い主がさらに本気に！！`,
    meterLabel: 'もふもふ度',
    skipLabel: '結果へ ⏭',
    ownerPops: ['💖 もふもふ！', '💕 猫吸い最高！', '💖 もちもち！', '💕 かわいすぎ！', '💖 わしゃわしゃ！'],
    catPops: ['💢 離せー！', '💢 イカ耳限界！', '🙀 解せぬ…', '💢 顔やめろ！', '💢 威厳ゼロ！'],
    resultSummary: (styleName, n) =>
      n > 0
        ? `🐾 お仕置き：${styleName}（${n}回暴れて逆効果！）`
        : `🐾 お仕置き：${styleName}（完全イカ耳で虚無顔）`,
  },
};

export const ROOM_THEME_LABELS: Record<
  Locale,
  {
    roomLabel: string;
    timeLabel: string;
    rooms: { studio: string; girls: string };
    times: { day: string; sunset: string; night: string };
  }
> = {
  'zh-TW': {
    roomLabel: '房間風格',
    timeLabel: '時段光影',
    rooms: { studio: '🏠 男主書房', girls: '🌸 女生房間' },
    times: { day: '☀️ 白天', sunset: '🌇 傍晚', night: '🌙 晚上' },
  },
  en: {
    roomLabel: 'Room',
    timeLabel: 'Time',
    rooms: { studio: '🏠 Studio', girls: '🌸 Cozy Room' },
    times: { day: '☀️ Day', sunset: '🌇 Sunset', night: '🌙 Night' },
  },
  ja: {
    roomLabel: '部屋',
    timeLabel: '時間帯',
    rooms: { studio: '🏠 書斎', girls: '🌸 マイルーム' },
    times: { day: '☀️ 昼', sunset: '🌇 夕方', night: '🌙 夜' },
  },
};

export function detectInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'zh-TW';
  const saved = window.localStorage.getItem('pawty_locale');
  if (saved === 'zh-TW' || saved === 'en' || saved === 'ja') return saved;
  const lang = navigator.language.toLowerCase();
  if (lang.startsWith('ja')) return 'ja';
  if (lang.startsWith('zh')) return 'zh-TW';
  return 'en';
}

export function formatSkinScore(score: number, skinId: SkinId, locale: Locale): string {
  const safe = Math.max(0, Math.round(score));
  if (skinId === 'snack') {
    if (locale === 'zh-TW') return `${safe} 片`;
    if (locale === 'ja') return `${safe} 枚`;
    return safe === 1 ? '1 bite' : `${safe} bites`;
  }
  if (locale === 'zh-TW') return `NT$${safe.toLocaleString('en-US')}`;
  if (locale === 'ja') return `¥${Math.round(safe * 4.8).toLocaleString('en-US')}`;
  return `$${Math.round(safe / 32).toLocaleString('en-US')}`;
}

export function getSkinTitle(score: number, skinId: SkinId, locale: Locale): string {
  const list = LOCALES[locale][skinId].titles;
  for (const t of list) {
    if (score >= t.minScore) return t.label;
  }
  return list[list.length - 1]?.label ?? '';
}
