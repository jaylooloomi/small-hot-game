import './portal.css';
import {
  PORTAL_GAMES,
  PortalComingSoonGame,
  PortalLocale,
  PortalPlayableGame,
} from './gamesCatalog';

const LOCALE_ORDER: PortalLocale[] = ['zh-TW', 'en', 'ja', 'ko'];
const LOCALE_LABELS: Record<PortalLocale, string> = {
  'zh-TW': '繁中',
  en: 'EN',
  ja: '日本語',
  ko: '한국어',
};

const PORTAL_LOCALE_KEY = 'pawty_portal_locale';
const GAME_LOCALE_KEY = 'pawty_locale';

function detectInitialPortalLocale(): PortalLocale {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(PORTAL_LOCALE_KEY);
    if (saved === 'zh-TW' || saved === 'en' || saved === 'ja' || saved === 'ko') {
      return saved;
    }
  }
  return 'zh-TW';
}

const PORTAL_COPY: Record<
  PortalLocale,
  {
    siteTitle: string;
    bioLine1: string;
    bioLine2: string;
    signLine1: string;
    signLine2: string;
    sectionTitle: string;
    sectionLead: string;
    soonHeading: string;
    soonLead: string;
    soonTag: string;
    bestLabel: (val: string) => string;
    aboutTitle: string;
    aboutDesc: string;
    githubLabel: string;
    creditNote: string;
    closeLabel: string;
  }
> = {
  'zh-TW': {
    siteTitle: '2am 直播小遊戲',
    bioLine1: '是一隻被禁止上桌的橘貓。',
    bioLine2: '專門做打開瀏覽器就能玩的爆笑小遊戲。',
    signLine1: '貓咪',
    signLine2: '禁止上桌',
    sectionTitle: '馬上就能玩',
    sectionLead: '免下載，手機跟電腦打開瀏覽器都能直接玩。',
    soonHeading: '即將推出的新點子',
    soonLead: '還在構想中的小遊戲題材，做好就會搬到上面開放試玩。',
    soonTag: '即將推出',
    bestLabel: (val) => `最高紀錄 ${val}`,
    aboutTitle: '關於 2am 直播小遊戲',
    aboutDesc:
      '不用安裝、點開就能跟觀眾一起笑場的小遊戲盒。每一款都盡量做到 3 秒看懂規則、1 分鐘分出勝負，之後還會繼續把腦洞做成新遊戲放進來。',
    githubLabel: 'GitHub 專案頁',
    creditNote: '素材均為 CC0 公共領域與原創製作 · 2am VTuber Playbox',
    closeLabel: '關閉',
  },
  en: {
    siteTitle: '2am Playbox',
    bioLine1: 'An orange cat banned from the desk.',
    bioLine2: 'Making tiny browser games you can play right away.',
    signLine1: 'NO CATS',
    signLine2: 'ON DESK',
    sectionTitle: 'Play Right Now',
    sectionLead: 'No downloads needed—plays right in your phone or desktop browser.',
    soonHeading: 'Ideas Brewing Next',
    soonLead: 'Early concepts still in the oven—not playable just yet.',
    soonTag: 'Coming soon',
    bestLabel: (val) => `Best ${val}`,
    aboutTitle: 'About 2am Playbox',
    aboutDesc:
      'A cozy box of instant 60-second browser games built for 2am live streams and quick breaks. Easy to grasp in 3 seconds, funny even when you lose.',
    githubLabel: 'GitHub Repository',
    creditNote: 'Built with CC0 public domain & original assets · 2am VTuber Playbox',
    closeLabel: 'Close',
  },
  ja: {
    siteTitle: '2am 配信ミニゲーム',
    bioLine1: '机に上がるのを禁止された茶トラ猫です。',
    bioLine2: 'すぐ遊べる小さなゲームを作っています。',
    signLine1: 'ネコ',
    signLine2: '机のり禁止',
    sectionTitle: 'すぐ遊べるゲーム',
    sectionLead: 'ダウンロードなしで、スマホでもパソコンでも遊べます。',
    soonHeading: '近日公開のアイデア',
    soonLead: 'まだ構想中の小さなゲームたち。できあがり次第追加します。',
    soonTag: '近日公開',
    bestLabel: (val) => `ベスト ${val}`,
    aboutTitle: 'このサイトについて',
    aboutDesc:
      'スマホでもパソコンでも、開いてすぐ遊べる小さなゲーム置き場です。配信の合間やちょっとした息抜きに、ぜひ遊んでみてください。',
    githubLabel: 'GitHubを見る',
    creditNote: 'CC0素材・オリジナル制作 · 2am VTuber Playbox',
    closeLabel: '閉じる',
  },
  ko: {
    siteTitle: '2am 라이브 미니게임',
    bioLine1: '책상 출입 금지당한 치즈태비 고양이입니다.',
    bioLine2: '브라우저로 바로 즐기는 작은 게임을 만들어요.',
    signLine1: '고양이',
    signLine2: '책상금지',
    sectionTitle: '바로 즐길 수 있는 게임',
    sectionLead: '설치 없이 스마트폰에서도 PC에서도 바로 플레이할 수 있어요.',
    soonHeading: '곧 공개될 아이디어',
    soonLead: '아직 구상 중인 신작들입니다. 완성되면 위쪽 목록에 추가돼요.',
    soonTag: '출시 예정',
    bestLabel: (val) => `최고 기록 ${val}`,
    aboutTitle: '2am 라이브 미니게임 소개',
    aboutDesc:
      '설치 없이 링크만 열면 방송 시청자와 함께 웃고 즐길 수 있는 작은 게임 상자입니다. 3초 만에 규칙을 이해하고 1분 안에 승부가 나는 유쾌한 게임들을 계속 채워 나가고 있어요.',
    githubLabel: 'GitHub 저장소',
    creditNote: 'CC0 퍼블릭 도메인 및 오리지널 제작 · 2am VTuber Playbox',
    closeLabel: '닫기',
  },
};

function resolveBaseUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${relPath.replace(/^\/+/, '')}`;
}

function readBestScore(game: PortalPlayableGame, locale: PortalLocale): string | null {
  if (!game.bestStorageKey || typeof window === 'undefined') return null;
  const raw = Number(window.localStorage.getItem(game.bestStorageKey) || '0');
  if (!Number.isFinite(raw) || raw <= 0) return null;
  if (game.scoreUnit === 'seconds') {
    const sec = raw.toFixed(1);
    if (locale === 'zh-TW') return `${sec} 秒`;
    if (locale === 'ja') return `${sec}秒`;
    if (locale === 'ko') return `${sec}초`;
    return `${sec}s`;
  }
  if (game.scoreUnit === 'levels') {
    if (locale === 'zh-TW') return `第 ${raw} 關`;
    if (locale === 'ja') return `レベル${raw}`;
    if (locale === 'ko') return `레벨 ${raw}`;
    return `Level ${raw}`;
  }
  if (game.scoreUnit === 'points') {
    if (locale === 'zh-TW') return `${raw} 分`;
    if (locale === 'ja') return `${raw}点`;
    if (locale === 'ko') return `${raw}점`;
    return `${raw} pts`;
  }
  if (game.scoreUnit === 'bites') {
    if (locale === 'zh-TW') return `${raw} 片`;
    if (locale === 'ja') return `${raw} 枚`;
    if (locale === 'ko') return `${raw}개`;
    return `${raw} bites`;
  }
  if (locale === 'zh-TW') return `NT$${raw.toLocaleString('en-US')}`;
  if (locale === 'ja') return `¥${Math.round(raw * 4.8).toLocaleString('en-US')}`;
  if (locale === 'ko') return `₩${Math.round(raw * 42).toLocaleString('en-US')}`;
  return `$${Math.round(raw / 32).toLocaleString('en-US')}`;
}

/** Preserve backwards compatibility with old `?skin=cat` / `?skin=snack` links */
function maybeRedirectLegacySkinParam(): boolean {
  if (typeof window === 'undefined') return false;
  const skin = new URLSearchParams(window.location.search).get('skin');
  if (skin === 'cat') {
    window.location.replace(resolveBaseUrl('games/pawty-crasher/'));
    return true;
  }
  if (skin === 'snack') {
    window.location.replace(resolveBaseUrl('games/snack-sneak/'));
    return true;
  }
  return false;
}

/**
 * Handcrafted kumao.app-inspired storybook hero with Taiwanese skyline silhouettes:
 * - Full-bleed edge-to-edge layered mountain pines + iconic Taiwan landmarks (Taipei 101, Mazu with phoenix crown & tassels, swallowtail temple roofs, Kaohsiung 85 Tower, Eluanbi Lighthouse & glowing Pingxi sky lanterns)
 * - One continuous sweeping warm-cream cat silhouette rising big & cozy beside the title/bio
 * - Clean, iconic kawaii orange tabby face (soft tabby crown stripes, big blinking eyes, rosy cheeks, cream muzzle)
 * - Crooked wooden "貓咪 禁止上桌" sign nestled naturally in the left valley below the bio
 */
function buildPeekingCatHeroSvg(signLine1: string, signLine2: string): string {
  return `
    <!-- Full-bleed atmospheric layered Taiwan mountain & cultural skyline spanning 100% viewport width -->
    <svg class="hero-backdrop-svg" viewBox="0 0 1920 380" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="tw-lantern-glow" cx="50%" cy="62%" r="60%">
          <stop offset="0%" stop-color="#ffe7a8" stop-opacity="0.72"/>
          <stop offset="65%" stop-color="#f2b866" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#f2b866" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="tw-beacon-l" x1="100%" y1="50%" x2="0%" y2="50%">
          <stop offset="0%" stop-color="#fff0c2" stop-opacity="0.26"/>
          <stop offset="100%" stop-color="#fff0c2" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="tw-beacon-r" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stop-color="#fff0c2" stop-opacity="0.26"/>
          <stop offset="100%" stop-color="#fff0c2" stop-opacity="0"/>
        </linearGradient>
      </defs>

      <!-- Far soft layer: gentle Taiwanese mountain ridge & misty cypress silhouettes -->
      <g fill="#224e46" opacity="0.72">
        <path d="M0 380 L0 218 L48 148 L96 218 L150 158 L204 224 L262 128 L322 224 L378 156 L432 226 L496 118 L560 226 L620 148 L676 228 L742 120 L802 226 L864 152 L924 226 L990 112 L1052 226 L1116 150 L1176 228 L1242 122 L1302 226 L1364 152 L1422 224 L1488 124 L1548 224 L1608 150 L1666 222 L1730 120 L1790 222 L1852 148 L1920 218 L1920 380 Z"/>
      </g>

      <!-- Pingxi Sky Lanterns (平溪天燈) gently drifting in the dusk sky -->
      <g transform="translate(196 106)">
        <g class="sky-lantern sky-lantern-a">
          <ellipse cx="0" cy="4" rx="22" ry="22" fill="url(#tw-lantern-glow)"/>
          <path d="M-8 -8 C-8 -16, 8 -16, 8 -8 L6 7 L-6 7 Z" fill="#e8c37a" opacity="0.34"/>
          <ellipse cx="0" cy="6" rx="4.5" ry="2.2" fill="#ffe9b0" opacity="0.62"/>
        </g>
      </g>
      <g transform="translate(372 114)">
        <g class="sky-lantern sky-lantern-b">
          <ellipse cx="0" cy="4" rx="26" ry="26" fill="url(#tw-lantern-glow)"/>
          <path d="M-10 -9 C-10 -19, 10 -19, 10 -9 L7.5 8 L-7.5 8 Z" fill="#e8c37a" opacity="0.42"/>
          <ellipse cx="0" cy="7" rx="5.5" ry="2.5" fill="#ffe9b0" opacity="0.72"/>
        </g>
      </g>
      <g transform="translate(1322 112)">
        <g class="sky-lantern sky-lantern-c">
          <ellipse cx="0" cy="4" rx="24" ry="24" fill="url(#tw-lantern-glow)"/>
          <path d="M-9 -8 C-9 -17, 9 -17, 9 -8 L6.8 7.5 L-6.8 7.5 Z" fill="#e8c37a" opacity="0.4"/>
          <ellipse cx="0" cy="6.5" rx="5" ry="2.3" fill="#ffe9b0" opacity="0.68"/>
        </g>
      </g>
      <g transform="translate(1576 96)">
        <g class="sky-lantern sky-lantern-a">
          <ellipse cx="0" cy="4" rx="25" ry="25" fill="url(#tw-lantern-glow)"/>
          <path d="M-9.5 -8.5 C-9.5 -18, 9.5 -18, 9.5 -8.5 L7 8 L-7 8 Z" fill="#e8c37a" opacity="0.4"/>
          <ellipse cx="0" cy="7" rx="5" ry="2.3" fill="#ffe9b0" opacity="0.7"/>
        </g>
      </g>
      <g transform="translate(1788 128)">
        <g class="sky-lantern sky-lantern-b">
          <ellipse cx="0" cy="4" rx="20" ry="20" fill="url(#tw-lantern-glow)"/>
          <path d="M-7.5 -7 C-7.5 -14.5, 7.5 -14.5, 7.5 -7 L5.5 6.5 L-5.5 6.5 Z" fill="#e8c37a" opacity="0.34"/>
          <ellipse cx="0" cy="5.5" rx="4" ry="2" fill="#ffe9b0" opacity="0.6"/>
        </g>
      </g>

      <!-- Mid deeper layer: iconic Taiwan cultural landmarks woven into dark mountain pines -->
      <g fill="#193d37">
        <!-- Flanking pines on far edges & inner valleys -->
        <path d="M-24 380 L28 192 L80 380 Z"/>
        <path d="M342 380 L398 178 L454 380 Z"/>
        <path d="M590 380 L648 186 L706 380 Z"/>
        <path d="M726 380 L786 154 L846 380 Z"/>
        <path d="M1248 380 L1306 168 L1364 380 Z"/>
        <path d="M1582 380 L1632 184 L1682 380 Z"/>
        <path d="M1840 380 L1896 176 L1952 380 Z"/>

        <!-- [Far-Left] 鵝鑾鼻燈塔 (Eluanbi Lighthouse) + soft dusk light beams -->
        <g transform="translate(116 0)">
          <polygon points="-10,188 -96,158 -96,214" fill="url(#tw-beacon-l)"/>
          <polygon points="10,188 96,158 96,214" fill="url(#tw-beacon-r)"/>
          <!-- Dome & lantern gallery -->
          <path d="M-11 180 C-11 168, 11 168, 11 180 Z"/>
          <rect x="-1.5" y="160" width="3" height="12" rx="1"/>
          <rect x="-13" y="180" width="26" height="4" rx="1"/>
          <rect x="-9" y="184" width="18" height="14"/>
          <rect x="-6" y="186" width="12" height="10" fill="#ffe9ad" opacity="0.32"/>
          <rect x="-15" y="198" width="30" height="5" rx="1.5"/>
          <!-- Tapered lighthouse tower & walled base -->
          <polygon points="-13,203 13,203 20,318 -20,318"/>
          <rect x="-32" y="290" width="64" height="36" rx="2"/>
        </g>

        <!-- [Left-Mid] 台灣傳統媽祖廟燕尾屋脊 (Taiwanese Temple Swallowtail Roof) -->
        <g transform="translate(268 0)">
          <!-- Upper upturned swallowtail roof + central roof pearl -->
          <circle cx="0" cy="204" r="4.5"/>
          <path d="M-46 218 C-34 218, -22 214, -10 209 L10 209 C22 214, 34 218, 46 218 C52 218, 57 212, 60 204 C59 216, 52 225, 42 227 L48 240 L-48 240 L-42 227 C-52 225, -59 216, -60 204 C-57 212, -52 218, -46 218 Z"/>
          <!-- Lower sweeping eaves -->
          <path d="M-74 252 C-58 252, -46 247, -36 242 L36 242 C46 247, 58 252, 74 252 C82 252, 88 245, 92 236 C90 250, 82 260, 70 262 L76 272 L-76 272 L-70 262 C-82 260, -90 250, -92 236 C-88 245, -82 252, -74 252 Z"/>
          <!-- Temple body & pillars -->
          <rect x="-64" y="270" width="128" height="56"/>
          <!-- Subtle hanging temple lanterns under eaves -->
          <ellipse cx="-52" cy="278" rx="4.5" ry="6.5" fill="#f3c574" opacity="0.34"/>
          <ellipse cx="52" cy="278" rx="4.5" ry="6.5" fill="#f3c574" opacity="0.34"/>
        </g>

        <!-- [Left-Inner — Visible on ALL screens] 媽祖娘娘剪影 (Mazu Goddess: Phoenix Crown, Tassels, Halo & Flowing Ribbons) -->
        <g transform="translate(524 0)">
          <!-- Soft sacred halo (圓光) behind Mazu's crown -->
          <circle cx="0" cy="186" r="46" fill="#2d6d60" opacity="0.45"/>
          <circle cx="0" cy="186" r="39" fill="none" stroke="#458e7e" stroke-width="2" opacity="0.42"/>
          <!-- Celestial flowing ribbons (仙氣飄帶) drifting symmetrically -->
          <path d="M-28 228 C-56 226, -74 246, -68 274 C-64 292, -50 302, -42 320 L-32 318 C-40 298, -54 288, -56 270 C-58 252, -46 240, -24 242 Z"/>
          <path d="M28 228 C56 226, 74 246, 68 274 C64 292, 50 302, 42 320 L32 318 C40 298, 54 288, 56 270 C58 252, 46 240, 24 242 Z"/>
          <!-- Imperial Phoenix Crown (鳳冠冕板 + 鳳翅) -->
          <path d="M-36 155 L36 155 L32 162 L-32 162 Z"/>
          <path d="M-24 155 C-22 146, -12 142, 0 140 C12 142, 22 146, 24 155 Z"/>
          <circle cx="0" cy="139" r="4"/>
          <!-- Ornate upturned phoenix crown wings -->
          <path d="M-24 158 C-34 156, -42 149, -45 141 C-40 144, -34 147, -25 148 Z"/>
          <path d="M24 158 C34 156, 42 149, 45 141 C40 144, 34 147, 25 148 Z"/>
          <!-- Iconic Mazu beaded pearl fringes (冕旒垂珠) hanging from left & right of crown -->
          <g stroke="#193d37" stroke-width="2.1" stroke-linecap="round">
            <line x1="-32" y1="161" x2="-33" y2="191"/>
            <line x1="-25" y1="161" x2="-25.5" y2="188"/>
            <line x1="25" y1="161" x2="25.5" y2="188"/>
            <line x1="32" y1="161" x2="33" y2="191"/>
          </g>
          <circle cx="-33" cy="193" r="2.4"/>
          <circle cx="-25.5" cy="190" r="2.2"/>
          <circle cx="25.5" cy="190" r="2.2"/>
          <circle cx="33" cy="193" r="2.4"/>
          <!-- Serene head, neck & majestic wide-sleeved imperial robe -->
          <ellipse cx="0" cy="180" rx="16.5" ry="18.5"/>
          <rect x="-8" y="194" width="16" height="12"/>
          <path d="M-24 205 C-38 212, -46 232, -52 268 C-40 278, -32 280, -34 328 L34 328 C32 280, 40 278, 52 268 C46 232, 38 212, 24 205 Z"/>
          <!-- Subtle ceremonial tablet (奏板/朝笏) highlight in clasped hands -->
          <path d="M-5.5 216 L5.5 216 L4 248 L-4 248 Z" fill="#2c675b" opacity="0.65"/>
          <path d="M-18 248 Q0 256 18 248" fill="none" stroke="#2c675b" stroke-width="2.4" opacity="0.58"/>
          <!-- Lotus cloud pedestal -->
          <path d="M-54 326 Q-32 308 -14 316 Q0 306 14 316 Q32 308 54 326 L58 342 L-58 342 Z"/>
        </g>

        <!-- [Right-Inner — Visible on ALL screens] 台北 101 (Taipei 101 — 8 stacked bamboo tiers + spire) -->
        <g transform="translate(1396 0)">
          <!-- Spire needle & upper pinnacle -->
          <rect x="-1.6" y="48" width="3.2" height="44" rx="1.4"/>
          <polygon points="-5,88 5,88 8,104 -8,104"/>
          <polygon points="-13,104 13,104 11,114 -11,114"/>
          <!-- 8 iconic flaring bamboo-box tiers (斗形竹節) -->
          <polygon points="-20,114 20,114 14,132 -14,132"/>
          <polygon points="-21.5,132 21.5,132 15.5,150 -15.5,150"/>
          <polygon points="-23,150 23,150 17,168 -17,168"/>
          <polygon points="-24.5,168 24.5,168 18.5,186 -18.5,186"/>
          <polygon points="-26,186 26,186 20,204 -20,204"/>
          <polygon points="-27.5,204 27.5,204 21.5,222 -21.5,222"/>
          <polygon points="-29,222 29,222 23,240 -23,240"/>
          <polygon points="-30.5,240 30.5,240 24.5,258 -24.5,258"/>
          <!-- Iconic circular coin medallion motif & tapered base -->
          <polygon points="-26,258 26,258 40,334 -40,334"/>
          <circle cx="0" cy="264" r="6.5" fill="#2a6257" opacity="0.52"/>
          <!-- Subtle dusk window lines across tiers for crisp architectural read -->
          <g fill="#2b675b" opacity="0.44">
            <rect x="-11" y="120" width="22" height="2.4" rx="1"/>
            <rect x="-12" y="138" width="24" height="2.4" rx="1"/>
            <rect x="-13" y="156" width="26" height="2.4" rx="1"/>
            <rect x="-14" y="174" width="28" height="2.4" rx="1"/>
            <rect x="-15" y="192" width="30" height="2.4" rx="1"/>
            <rect x="-16" y="210" width="32" height="2.4" rx="1"/>
            <rect x="-17" y="228" width="34" height="2.4" rx="1"/>
            <rect x="-18" y="246" width="36" height="2.4" rx="1"/>
          </g>
        </g>

        <!-- [Right-Mid — Visible on 1280px+] 台灣宮廟牌樓 / 燕尾亭 (Taiwanese Pavilion Swallowtail Eaves) -->
        <g transform="translate(1522 0)">
          <circle cx="0" cy="222" r="4"/>
          <path d="M-36 234 C-26 234, -16 230, -8 226 L8 226 C16 230, 26 234, 36 234 C42 234, 46 229, 49 222 C48 232, 42 240, 34 242 L38 252 L-38 252 L-34 242 C-42 240, -48 232, -49 222 C-46 229, -42 234, -36 234 Z"/>
          <path d="M-56 264 C-44 264, -34 260, -26 255 L26 255 C34 260, 44 264, 56 264 C62 264, 67 258, 70 250 C68 262, 62 270, 52 272 L56 280 L-56 280 L-52 272 C-62 270, -68 262, -70 250 C-67 258, -62 264, -56 264 Z"/>
          <rect x="-46" y="278" width="92" height="48"/>
          <ellipse cx="-38" cy="286" rx="4" ry="5.5" fill="#f3c574" opacity="0.32"/>
          <ellipse cx="38" cy="286" rx="4" ry="5.5" fill="#f3c574" opacity="0.32"/>
        </g>

        <!-- [Far-Right — Wide monitors] 高雄 85 大樓 (Kaohsiung 85 Sky Tower — iconic "高" arch silhouette) -->
        <g transform="translate(1692 0)">
          <rect x="-1.5" y="108" width="3" height="32" rx="1"/>
          <polygon points="-10,140 10,140 16,158 -16,158"/>
          <rect x="-24" y="158" width="48" height="38" rx="1"/>
          <!-- Characteristic "高" open twin-pillar arch -->
          <path d="M-38 196 L38 196 L44 334 L16 334 L16 244 L-16 244 L-16 334 L-44 334 Z"/>
          <!-- Subtle center tower bridge -->
          <rect x="-16" y="196" width="32" height="16"/>
        </g>

        <!-- [Far-Right Edge] 美麗華摩天輪 (Miramar Ferris Wheel) -->
        <g transform="translate(1816 0)">
          <circle cx="0" cy="238" r="46" fill="none" stroke="#193d37" stroke-width="6"/>
          <circle cx="0" cy="238" r="28" fill="none" stroke="#193d37" stroke-width="2.2"/>
          <g stroke="#193d37" stroke-width="2">
            <line x1="0" y1="192" x2="0" y2="284"/>
            <line x1="-46" y1="238" x2="46" y2="238"/>
            <line x1="-32.5" y1="205.5" x2="32.5" y2="270.5"/>
            <line x1="-32.5" y1="270.5" x2="32.5" y2="205.5"/>
          </g>
          <path d="M-26 326 L0 238 L26 326" fill="none" stroke="#193d37" stroke-width="6.5" stroke-linejoin="round"/>
        </g>
      </g>

      <!-- Dark forest floor ridge + seamless full-width warm-cream horizon skirt -->
      <path d="M0 302 Q480 282 960 296 T1920 300 L1920 380 L0 380 Z" fill="#14322d"/>
      <path d="M0 342 Q960 326 1920 342 L1920 380 L0 380 Z" fill="#f5e6c8"/>
    </svg>

    <!-- Centered hero mascot + crooked wooden sign (never cropped on wide monitors) -->
    <svg class="hero-art-svg" viewBox="0 0 1280 390" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <!-- Crooked wooden warning sign tucked naturally in the left valley below the bio -->
      <g class="hero-sign-group" transform="translate(306 198) rotate(-4.5)">
        <rect x="64" y="82" width="16" height="106" rx="4" fill="#7a4c28"/>
        <rect x="0" y="0" width="144" height="88" rx="8" fill="#a86d3e"/>
        <rect x="0" y="0" width="144" height="11" rx="5" fill="#bc804d"/>
        <circle cx="15" cy="15" r="3" fill="#6b4120"/>
        <circle cx="129" cy="15" r="3" fill="#6b4120"/>
        <text x="72" y="39" text-anchor="middle" fill="#3a2213" font-family="'Zen Maru Gothic', 'Noto Sans TC', 'Noto Sans KR', sans-serif" font-size="21" font-weight="900">${signLine1}</text>
        <text x="72" y="68" text-anchor="middle" fill="#3a2213" font-family="'Zen Maru Gothic', 'Noto Sans TC', 'Noto Sans KR', sans-serif" font-size="21.5" font-weight="900">${signLine2}</text>
      </g>

      <!-- Big plush rounded cat ears rising smoothly from the cream silhouette -->
      <path d="M598 184 C568 58, 636 16, 718 102 Z" fill="#f5e6c8"/>
      <path d="M618 162 C600 94, 638 72, 686 116 Z" fill="#f6c7b5" opacity="0.88"/>
      <path d="M978 184 C1008 58, 940 16, 858 102 Z" fill="#f5e6c8"/>
      <path d="M958 162 C976 94, 938 72, 890 116 Z" fill="#f6c7b5" opacity="0.88"/>

      <!-- One sweeping, seamless kumao-style hill curve: melts from left/right edges into BIG plump cat head! -->
      <path d="M0 349 C185 349, 366 346, 466 312 C540 286, 566 232, 600 166 C636 96, 706 72, 788 72 C870 72, 940 96, 976 166 C1010 232, 1036 286, 1110 312 C1176 335, 1228 345, 1280 349 L1280 396 L0 396 Z" fill="#f5e6c8"/>

      <!-- Soft warm ginger tabby crown & 3 rounded forehead stripes (gentle storybook tint, zero harsh borders) -->
      <path d="M624 148 C658 92, 718 72, 788 72 C858 72, 918 92, 952 148 C902 122, 846 114, 788 114 C730 114, 674 122, 624 148 Z" fill="#f1be78" opacity="0.86"/>
      <g fill="#e09248" opacity="0.88">
        <rect x="777" y="72" width="22" height="48" rx="11"/>
        <rect x="734" y="81" width="18" height="40" rx="9" transform="rotate(-11 743 101)"/>
        <rect x="824" y="81" width="18" height="40" rx="9" transform="rotate(11 833 101)"/>
      </g>

      <!-- Big expressive blinking eyes (kumao proportions) -->
      <g class="cat-eyes">
        <ellipse cx="690" cy="242" rx="17" ry="21" fill="#462d1e"/>
        <circle cx="685" cy="233" r="5" fill="#fffaf0"/>
        <ellipse cx="886" cy="242" rx="17" ry="21" fill="#462d1e"/>
        <circle cx="881" cy="233" r="5" fill="#fffaf0"/>
      </g>

      <!-- Soft rosy cheeks -->
      <ellipse cx="626" cy="286" rx="34" ry="22" fill="#f29d94" opacity="0.78"/>
      <ellipse cx="950" cy="286" rx="34" ry="22" fill="#f29d94" opacity="0.78"/>

      <!-- Pure warm-white oval muzzle + cute button nose & gentle cat smile -->
      <ellipse cx="788" cy="264" rx="74" ry="50" fill="#fffdf7"/>
      <ellipse cx="788" cy="246" rx="19" ry="13.5" fill="#4a2f1f"/>
      <path d="M788 258 C788 273, 766 277, 756 266 M788 258 C788 273, 810 277, 820 266" fill="none" stroke="#4a2f1f" stroke-width="5" stroke-linecap="round"/>

      <!-- Delicate minimal cat whiskers -->
      <g stroke="#c69c72" stroke-width="3.6" stroke-linecap="round" opacity="0.78">
        <line x1="600" y1="252" x2="546" y2="244"/>
        <line x1="598" y1="272" x2="542" y2="276"/>
        <line x1="976" y1="252" x2="1030" y2="244"/>
        <line x1="978" y1="272" x2="1034" y2="276"/>
      </g>
    </svg>
  `;
}

/** Overlapping cat feet peeking from beneath the rounded belly (just like kumao.app's bear feet!) */
function buildBottomFeetSvg(): string {
  return `
    <svg class="paws-feet-svg" viewBox="0 0 520 104" aria-hidden="true">
      <g transform="translate(36 8)">
        <ellipse cx="86" cy="52" rx="74" ry="42" fill="#f5e6c8"/>
        <ellipse cx="86" cy="58" rx="28" ry="20" fill="#f29f8d"/>
        <circle cx="52" cy="36" r="11" fill="#f29f8d"/>
        <circle cx="86" cy="28" r="12" fill="#f29f8d"/>
        <circle cx="120" cy="36" r="11" fill="#f29f8d"/>
      </g>
      <g transform="translate(312 8)">
        <ellipse cx="86" cy="52" rx="74" ry="42" fill="#f5e6c8"/>
        <ellipse cx="86" cy="58" rx="28" ry="20" fill="#f29f8d"/>
        <circle cx="52" cy="36" r="11" fill="#f29f8d"/>
        <circle cx="86" cy="28" r="12" fill="#f29f8d"/>
        <circle cx="120" cy="36" r="11" fill="#f29f8d"/>
      </g>
    </svg>
  `;
}

function renderPlayableCard(game: PortalPlayableGame, locale: PortalLocale): string {
  const t = PORTAL_COPY[locale];
  const c = game.copy[locale];
  const href = resolveBaseUrl(game.route);
  const coverSrc = resolveBaseUrl(game.coverImage);
  const best = readBestScore(game, locale);

  return `
    <li class="game-card" data-game-id="${game.id}">
      <a class="card-main-link" href="${href}">
        <div class="card-cover-wrap">
          <img class="card-cover" src="${coverSrc}" width="1200" height="630" alt="${c.title}" />
        </div>
        <div class="card-title-row">
          <h3 class="card-title">${c.title}</h3>
          ${best ? `<span class="card-best">${t.bestLabel(best)}</span>` : ''}
        </div>
        <p class="card-desc">${c.description}</p>
      </a>
      <div class="card-actions">
        <a class="btn-pill btn-play" href="${href}">${c.playLabel}</a>
        <button type="button" class="btn-pill btn-howto" data-howto="${game.id}">${c.howToLabel}</button>
      </div>
    </li>
  `;
}

function renderComingSoonCard(game: PortalComingSoonGame, locale: PortalLocale): string {
  const t = PORTAL_COPY[locale];
  const c = game.copy[locale];
  const coverSrc = resolveBaseUrl(game.coverImage);

  return `
    <li class="soon-card" data-game-id="${game.id}">
      <img class="soon-thumb" src="${coverSrc}" width="82" height="82" loading="lazy" alt="${c.title}" />
      <div class="soon-body">
        <div class="soon-head">
          <h3 class="soon-title">${c.title}</h3>
          <span class="soon-tag">${t.soonTag}</span>
        </div>
        <p class="soon-desc">${c.description}</p>
      </div>
    </li>
  `;
}

class StreamPlayboxPortal {
  private root: HTMLElement;
  private locale: PortalLocale = detectInitialPortalLocale();
  private activeHowToId: string | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    this.render();
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.activeHowToId) {
        this.activeHowToId = null;
        this.syncHowToModal();
      }
    });
  }

  private render(): void {
    const t = PORTAL_COPY[this.locale];
    document.title = `${t.siteTitle} — VTuber Playbox`;
    document.documentElement.lang = this.locale === 'zh-TW' ? 'zh-Hant' : this.locale;

    const playable = PORTAL_GAMES.filter((g): g is PortalPlayableGame => g.status === 'playable');
    const comingSoon = PORTAL_GAMES.filter((g): g is PortalComingSoonGame => g.status === 'coming-soon');
    // 三欄排版除不盡時，前 2 或前 4 張改成兩欄大卡，最後一列才不會落單
    const rest = playable.length % 3;
    const gridClass =
      playable.length < 4 || rest === 0 ? '' : rest === 1 ? 'has-featured-four' : 'has-featured-pair';

    const playableHtml = playable.map((g) => renderPlayableCard(g, this.locale)).join('');
    const soonHtml = comingSoon.map((g) => renderComingSoonCard(g, this.locale)).join('');

    this.root.innerHTML = `
      <header class="site-hero">
        <div class="hero-inner">
          <div class="hero-top-row">
            <div class="hero-copy">
              <h1 class="site-title">${t.siteTitle}</h1>
              <p class="site-bio">${t.bioLine1}<br/>${t.bioLine2}</p>
            </div>
            <button type="button" class="lang-pill" id="portal-lang-btn" aria-label="Switch Language">${LOCALE_LABELS[this.locale]}</button>
          </div>
        </div>
        <div class="hero-art-wrap">
          ${buildPeekingCatHeroSvg(t.signLine1, t.signLine2)}
        </div>
      </header>

      <main class="games-stage" id="games">
        <section class="stage-inner stage-section">
          <h2 class="section-heading">${t.sectionTitle}</h2>
          <p class="section-lead">${t.sectionLead}</p>
          <ul class="games-list ${gridClass}" id="portal-games-grid">
            ${playableHtml}
          </ul>
        </section>

        ${
          comingSoon.length > 0
            ? `
          <section class="stage-inner stage-section">
            <h2 class="section-heading">${t.soonHeading}</h2>
            <p class="section-lead">${t.soonLead}</p>
            <ul class="soon-list" id="portal-soon-grid">
              ${soonHtml}
            </ul>
          </section>
        `
            : ''
        }
      </main>

      <footer class="site-footer">
        ${buildBottomFeetSvg()}
        <div class="footer-inner">
          <h2 class="footer-title">${t.aboutTitle}</h2>
          <p class="footer-desc">${t.aboutDesc}</p>
          <div class="footer-links">
            <a class="footer-btn" href="https://github.com/jaylooloomi/vtuber-playbox" target="_blank" rel="noopener">${t.githubLabel}</a>
            <span class="footer-note">${t.creditNote}</span>
          </div>
        </div>
      </footer>

      <div class="howto-backdrop hidden" id="howto-backdrop" role="dialog" aria-modal="true" aria-labelledby="howto-title">
        <div class="howto-card" id="howto-card"></div>
      </div>
    `;

    document.getElementById('portal-lang-btn')?.addEventListener('click', () => {
      const idx = LOCALE_ORDER.indexOf(this.locale);
      this.locale = LOCALE_ORDER[(idx + 1) % LOCALE_ORDER.length];
      window.localStorage.setItem(PORTAL_LOCALE_KEY, this.locale);
      if (this.locale === 'zh-TW' || this.locale === 'en' || this.locale === 'ja') {
        window.localStorage.setItem(GAME_LOCALE_KEY, this.locale);
      }
      this.render();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-howto]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeHowToId = btn.dataset.howto ?? null;
        this.syncHowToModal();
      });
    });

    const backdrop = document.getElementById('howto-backdrop');
    backdrop?.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        this.activeHowToId = null;
        this.syncHowToModal();
      }
    });

    this.syncHowToModal();
  }

  private syncHowToModal(): void {
    const backdrop = document.getElementById('howto-backdrop');
    const card = document.getElementById('howto-card');
    if (!backdrop || !card) return;

    const game = PORTAL_GAMES.find((g) => g.id === this.activeHowToId);
    if (!game || game.status !== 'playable') {
      backdrop.classList.add('hidden');
      return;
    }

    const t = PORTAL_COPY[this.locale];
    const c = game.copy[this.locale];
    const href = resolveBaseUrl(game.route);

    card.innerHTML = `
      <div class="howto-head">
        <h3 class="howto-title" id="howto-title">${c.title} · ${c.howToLabel}</h3>
        <button type="button" class="howto-close" id="howto-close-btn" aria-label="${t.closeLabel}">×</button>
      </div>
      <ol class="howto-steps">
        ${c.howToSteps.map((step) => `<li>${step}</li>`).join('')}
      </ol>
      <p class="howto-tip">${c.tip}</p>
      <div class="howto-actions">
        <button type="button" class="btn-pill btn-howto" id="howto-cancel-btn">${t.closeLabel}</button>
        <a class="btn-pill btn-play" href="${href}">${c.playLabel}</a>
      </div>
    `;

    backdrop.classList.remove('hidden');
    const close = () => {
      this.activeHowToId = null;
      this.syncHowToModal();
    };
    document.getElementById('howto-close-btn')?.addEventListener('click', close);
    document.getElementById('howto-cancel-btn')?.addEventListener('click', close);
  }
}

if (!maybeRedirectLegacySkinParam()) {
  const el = document.getElementById('portal-root');
  if (el) {
    new StreamPlayboxPortal(el);
  }
}
