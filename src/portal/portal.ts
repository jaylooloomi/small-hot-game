import './portal.css';
import { Locale, detectInitialLocale } from '../i18n/locales';
import { PORTAL_GAMES, PortalGameEntry } from './gamesCatalog';

const LOCALE_ORDER: Locale[] = ['zh-TW', 'en', 'ja'];
const LOCALE_LABELS: Record<Locale, string> = {
  'zh-TW': '繁中',
  en: 'EN',
  ja: '日本語',
};

const PORTAL_COPY: Record<
  Locale,
  {
    studioName: string;
    studioSub: string;
    liveTag: string;
    heroKicker: string;
    heroHeadlineA: string;
    heroHeadlineAccent: string;
    heroDesc: string;
    heroChips: readonly string[];
    sectionGamesTitle: string;
    sectionGamesSub: string;
    bestPrefix: string;
    footerLeft: string;
    footerRight: string;
  }
> = {
  'zh-TW': {
    studioName: '直播小遊戲',
    studioSub: 'STREAM PLAYBOX · 互動網頁遊戲盒',
    liveTag: '2 款即玩中',
    heroKicker: '免下載・打開瀏覽器 3 秒開玩',
    heroHeadlineA: '專為直播打造的',
    heroHeadlineAccent: '一分鐘爆笑小遊戲',
    heroDesc:
      '從 3D 物理拆家橘貓到課堂潛行偷吃，每款遊戲獨立極速載入、手機直式與電腦皆完美支援。挑一款直接開玩！',
    heroChips: ['⚡ 零安裝秒開', '📱 手機 / 電腦直覺單鍵', '🎨 寫實 3D ＋ 物理破碎'],
    sectionGamesTitle: '🎮 全部遊戲作品',
    sectionGamesSub: '每款遊戲皆有獨立網址與專屬引擎，持續擴充中',
    bestPrefix: '最高紀錄',
    footerLeft: '直播小遊戲 Stream Playbox · 100% 合法 CC0 與原創素材製作',
    footerRight: '支援手機直式 9:16 與桌機瀏覽器免費遊玩',
  },
  en: {
    studioName: 'STREAM PLAYBOX',
    studioSub: 'Live Interactive Mini-Game Studio',
    liveTag: '2 Games Live',
    heroKicker: 'Zero Download · Play in 3 Seconds',
    heroHeadlineA: 'Ridiculously Fun ',
    heroHeadlineAccent: '60-Second Stream Games',
    heroDesc:
      'From 3D physics-shattering orange cats to classroom snack stealth — each game ships in its own lightweight bundle for instant mobile & desktop play.',
    heroChips: ['⚡ Instant Browser Play', '📱 One-Button Mobile & PC', '🎨 Real-Time 3D & Physics'],
    sectionGamesTitle: '🎮 Game Collection',
    sectionGamesSub: 'Independent URLs & engines per title — more launching soon',
    bestPrefix: 'BEST',
    footerLeft: 'Stream Playbox · Built with 100% CC0 & original assets',
    footerRight: 'Optimized for 9:16 mobile & desktop browsers',
  },
  ja: {
    studioName: 'STREAM PLAYBOX',
    studioSub: '配信向けブラウザミニゲームボックス',
    liveTag: '2作品公開中',
    heroKicker: 'ダウンロード不要・3秒でプレイ開始',
    heroHeadlineA: '配信が盛り上がる',
    heroHeadlineAccent: '1分間爆笑ブラウザゲーム',
    heroDesc:
      'リアル3D破壊猫から授業中こっそりおやつまで、各タイトル独立ビルドで超高速起動。スマホ縦画面・PCどちらも無料で今すぐ遊べます！',
    heroChips: ['⚡ インストール不要', '📱 ワンボタン操作', '🎨 3D物理＆粉砕演出'],
    sectionGamesTitle: '🎮 ゲーム一覧',
    sectionGamesSub: '作品ごとに専用URL・独立エンジンで随時追加中',
    bestPrefix: 'ベスト',
    footerLeft: 'Stream Playbox · CC0＆オリジナル素材で制作',
    footerRight: 'スマホ縦画面 9:16・PCブラウザ対応',
  },
};

function resolveBaseUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${relPath.replace(/^\/+/, '')}`;
}

function readBestScore(game: PortalGameEntry, locale: Locale): string | null {
  if (!game.bestStorageKey || typeof window === 'undefined') return null;
  const raw = Number(window.localStorage.getItem(game.bestStorageKey) || '0');
  if (!Number.isFinite(raw) || raw <= 0) return null;
  if (game.scoreUnit === 'bites') {
    if (locale === 'zh-TW') return `${raw} 片`;
    if (locale === 'ja') return `${raw} 枚`;
    return `${raw} bites`;
  }
  if (locale === 'zh-TW') return `NT$${raw.toLocaleString('en-US')}`;
  if (locale === 'ja') return `¥${Math.round(raw * 4.8).toLocaleString('en-US')}`;
  return `$${Math.round(raw / 32).toLocaleString('en-US')}`;
}

/** Preserve backwards compatibility with old `?skin=cat` / `?skin=snack` bookmarks */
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

class ArcadePortalApp {
  private root: HTMLElement;
  private locale: Locale = detectInitialLocale();

  constructor(root: HTMLElement) {
    this.root = root;
    this.render();
  }

  private render(): void {
    const t = PORTAL_COPY[this.locale];
    const featured = PORTAL_GAMES.find((g) => g.featured) ?? PORTAL_GAMES[0];
    const featuredCopy = featured.copy[this.locale];
    const featuredBest = readBestScore(featured, this.locale);
    const featuredUrl = featured.route ? resolveBaseUrl(featured.route) : '#';

    document.title = `${t.studioName} — ${featuredCopy.title}`;

    const cardsHtml = PORTAL_GAMES.map((game) => {
      const c = game.copy[this.locale];
      const playable = game.status !== 'coming_soon' && Boolean(game.route);
      const href = game.route ? resolveBaseUrl(game.route) : '#';
      const coverSrc = resolveBaseUrl(game.coverImage);
      const best = readBestScore(game, this.locale);
      const tagHtml = game.techTags.map((tg) => `<span class="card-tag">${tg}</span>`).join('');

      const inner = `
        <div class="card-cover-wrap">
          <img class="card-cover" src="${coverSrc}" alt="${c.title}" loading="lazy" />
          <span class="card-badge">${c.badge}</span>
          <span class="card-num">${game.number}</span>
        </div>
        <div class="card-body">
          <h3 class="card-title">${c.title}</h3>
          <p class="card-tagline">${c.tagline}</p>
          <p class="card-desc">${c.description}</p>
          <div class="card-tags">${tagHtml}</div>
          <div class="card-footer">
            ${best ? `<span class="card-best">🏆 ${t.bestPrefix} ${best}</span>` : '<span></span>'}
            <span class="card-cta ${playable ? '' : 'is-disabled'}">${c.cta}${playable ? ' →' : ''}</span>
          </div>
        </div>
      `;

      if (playable) {
        return `<a class="game-card is-playable" href="${href}" style="--card-accent:${game.accentHex}" data-game-id="${game.id}">${inner}</a>`;
      }
      return `<article class="game-card is-coming" style="--card-accent:${game.accentHex}" data-game-id="${game.id}">${inner}</article>`;
    }).join('');

    this.root.innerHTML = `
      <div class="portal-shell">
        <header class="portal-nav">
          <a class="brand-lockup" href="${resolveBaseUrl('')}">
            <div class="brand-mark">🐾</div>
            <div>
              <div class="brand-name">${t.studioName}</div>
              <div class="brand-sub">${t.studioSub}</div>
            </div>
          </a>
          <div class="nav-actions">
            <span class="nav-pill nav-pill-live"><span class="live-dot"></span>${t.liveTag}</span>
            <button type="button" class="nav-pill" id="portal-lang-btn" aria-label="Switch Language">🌐 ${LOCALE_LABELS[this.locale]}</button>
          </div>
        </header>

        <section class="portal-hero">
          <div>
            <span class="hero-kicker">✨ ${t.heroKicker}</span>
            <h1 class="hero-title">${t.heroHeadlineA}<span>${t.heroHeadlineAccent}</span></h1>
            <p class="hero-desc">${t.heroDesc}</p>
            <div class="hero-pills">
              ${t.heroChips.map((chip) => `<span class="hero-chip">${chip}</span>`).join('')}
            </div>
            <div class="hero-cta-row">
              <a class="btn-play-hero" id="hero-play-btn" href="${featuredUrl}">▶ ${featuredCopy.cta}：${featuredCopy.title}</a>
              ${featuredBest ? `<span class="hero-best-badge">🏆 ${t.bestPrefix} ${featuredBest}</span>` : ''}
            </div>
          </div>

          <a class="hero-visual" href="${featuredUrl}" aria-label="${featuredCopy.title}">
            <div class="hero-main-shot">
              <img src="${resolveBaseUrl(featured.coverImage)}" alt="${featuredCopy.title}" />
              <span class="hero-shot-tag">${featuredCopy.badge} · ${featuredCopy.title}</span>
              ${
                featured.secondaryImage
                  ? `<div class="hero-mini-pip"><img src="${resolveBaseUrl(featured.secondaryImage)}" alt="Girls Room Preview" /></div>`
                  : ''
              }
            </div>
          </a>
        </section>

        <div class="section-head">
          <div>
            <h2 class="section-title">${t.sectionGamesTitle}</h2>
            <p class="section-sub">${t.sectionGamesSub}</p>
          </div>
        </div>

        <main class="games-grid" id="portal-games-grid">
          ${cardsHtml}
        </main>

        <footer class="portal-footer">
          <span>${t.footerLeft}</span>
          <span>${t.footerRight}</span>
        </footer>
      </div>
    `;

    document.getElementById('portal-lang-btn')?.addEventListener('click', () => {
      const idx = LOCALE_ORDER.indexOf(this.locale);
      this.locale = LOCALE_ORDER[(idx + 1) % LOCALE_ORDER.length];
      window.localStorage.setItem('pawty_locale', this.locale);
      this.render();
    });
  }
}

if (!maybeRedirectLegacySkinParam()) {
  const el = document.getElementById('portal-root');
  if (el) {
    new ArcadePortalApp(el);
  }
}
