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
    siteTitle: '直播小遊戲',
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
    aboutTitle: '關於直播小遊戲',
    aboutDesc:
      '不用安裝、點開就能跟觀眾一起笑場的小遊戲盒。每一款都盡量做到 3 秒看懂規則、1 分鐘分出勝負，之後還會繼續把腦洞做成新遊戲放進來。',
    githubLabel: 'GitHub 專案頁',
    creditNote: '素材均為 CC0 公共領域與原創製作 · Stream Playbox',
    closeLabel: '關閉',
  },
  en: {
    siteTitle: 'Stream Playbox',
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
    aboutTitle: 'About Stream Playbox',
    aboutDesc:
      'A cozy box of instant 60-second browser games built for live streams and quick breaks. Easy to grasp in 3 seconds, funny even when you lose.',
    githubLabel: 'GitHub Repository',
    creditNote: 'Built with CC0 public domain & original assets · Stream Playbox',
    closeLabel: 'Close',
  },
  ja: {
    siteTitle: '配信ミニゲーム',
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
    creditNote: 'CC0素材・オリジナル制作 · Stream Playbox',
    closeLabel: '閉じる',
  },
  ko: {
    siteTitle: '라이브 미니게임',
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
    aboutTitle: '라이브 미니게임 소개',
    aboutDesc:
      '설치 없이 링크만 열면 방송 시청자와 함께 웃고 즐길 수 있는 작은 게임 상자입니다. 3초 만에 규칙을 이해하고 1분 안에 승부가 나는 유쾌한 게임들을 계속 채워 나가고 있어요.',
    githubLabel: 'GitHub 저장소',
    creditNote: 'CC0 퍼블릭 도메인 및 오리지널 제작 · Stream Playbox',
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
 * Handcrafted kumao.app-inspired storybook hero:
 * - Full-bleed edge-to-edge layered dusk forest / cozy rooftop silhouettes (never clipped abruptly on 1920px+)
 * - One continuous sweeping warm-cream cat silhouette rising big & cozy beside the title/bio
 * - Clean, iconic kawaii orange tabby face (soft tabby crown stripes, big blinking eyes, rosy cheeks, cream muzzle)
 * - Crooked wooden "貓咪 禁止上桌" sign nestled naturally in the left valley below the bio
 */
function buildPeekingCatHeroSvg(signLine1: string, signLine2: string): string {
  return `
    <!-- Full-bleed atmospheric layered silhouette spanning 100% viewport width -->
    <svg class="hero-backdrop-svg" viewBox="0 0 1920 380" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <!-- Far soft layer: gentle pine silhouettes & distant dusk ridge -->
      <g fill="#224e46" opacity="0.72">
        <path d="M0 380 L0 210 L42 125 L84 210 L118 148 L156 218 L208 104 L262 218 L302 152 L346 220 L402 92 L460 220 L512 140 L566 226 L628 112 L686 226 L748 146 L802 224 L868 96 L928 224 L986 150 L1044 226 L1110 108 L1168 226 L1224 148 L1280 222 L1344 98 L1404 222 L1462 146 L1518 220 L1582 104 L1642 220 L1698 144 L1754 218 L1816 112 L1874 218 L1920 142 L1920 380 Z"/>
      </g>
      <!-- Mid deeper layer: richer rhythmic pines + subtle Taipei 101 silhouette on left -->
      <g fill="#193d37">
        <path d="M-20 380 L38 174 L96 380 Z"/>
        <path d="M98 380 L166 138 L234 380 Z"/>
        <path d="M236 380 L294 182 L352 380 Z"/>
        <path d="M358 380 L428 130 L498 380 Z"/>
        <path d="M510 380 L578 164 L646 380 Z"/>
        <path d="M652 380 L718 142 L784 380 Z"/>
        <path d="M1230 380 L1296 152 L1362 380 Z"/>
        <path d="M1372 380 L1446 126 L1520 380 Z"/>
        <path d="M1532 380 L1594 170 L1656 380 Z"/>
        <path d="M1664 380 L1738 134 L1812 380 Z"/>
        <path d="M1806 380 L1874 168 L1942 380 Z"/>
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
    document.title = `${t.siteTitle} — Stream Playbox`;
    document.documentElement.lang = this.locale === 'zh-TW' ? 'zh-Hant' : this.locale;

    const playable = PORTAL_GAMES.filter((g): g is PortalPlayableGame => g.status === 'playable');
    const comingSoon = PORTAL_GAMES.filter((g): g is PortalComingSoonGame => g.status === 'coming-soon');
    const gridClass =
      playable.length === 4 ? 'is-four-grid' : playable.length >= 5 ? 'has-featured-pair' : '';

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
            <a class="footer-btn" href="https://github.com/jaylooloomi/stream-playbox" target="_blank" rel="noopener">${t.githubLabel}</a>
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
