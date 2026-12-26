import './portal.css';
import { Locale, detectInitialLocale } from '../i18n/locales';
import { PORTAL_GAMES, PortalGameEntry, PortalPlayableGame } from './gamesCatalog';

const LOCALE_ORDER: Locale[] = ['zh-TW', 'en', 'ja'];
const LOCALE_LABELS: Record<Locale, string> = {
  'zh-TW': '繁中',
  en: 'EN',
  ja: '日本語',
};

const PORTAL_COPY: Record<
  Locale,
  {
    siteTitle: string;
    bioLine1: string;
    bioLine2: string;
    signLine1: string;
    signLine2: string;
    sectionTitle: string;
    sectionLead: string;
    sectionNote: string;
    listLabel: string;
    playableTag: string;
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
    bioLine1: '是一隻抱著手把不放的水獺。',
    bioLine2: '專門做打開瀏覽器就能玩的爆笑小遊戲。',
    signLine1: '水獺只准',
    signLine2: '玩遊戲',
    sectionTitle: '馬上就能玩',
    sectionLead: '免下載，手機跟電腦打開瀏覽器都能直接玩。',
    sectionNote: '標示「即將推出」的是還在製作中的新題材，目前還不能玩。',
    listLabel: '遊戲列表',
    playableTag: '可以玩',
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
    bioLine1: 'An otter who never lets go of the controller.',
    bioLine2: 'Making tiny chaotic browser games you can play right away.',
    signLine1: 'OTTERS',
    signLine2: 'GAMES ONLY',
    sectionTitle: 'Play Right Now',
    sectionLead: 'No downloads needed—plays right in your phone or desktop browser.',
    sectionNote: 'Cards tagged “Coming soon” are still in the workshop and not playable yet.',
    listLabel: 'Game list',
    playableTag: 'Playable',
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
    bioLine1: 'コントローラーを離さないカワウソです。',
    bioLine2: 'すぐ遊べる小さなゲームを作っています。',
    signLine1: 'カワウソは',
    signLine2: 'ゲームだけ',
    sectionTitle: 'すぐ遊べるゲーム',
    sectionLead: 'ダウンロードなしで、スマホでもパソコンでも遊べます。',
    sectionNote: '「近日公開」の作品はまだ制作中で、今は遊べません。',
    listLabel: 'ゲーム一覧',
    playableTag: 'プレイ可能',
    soonTag: '近日公開',
    bestLabel: (val) => `ベスト ${val}`,
    aboutTitle: 'このサイトについて',
    aboutDesc:
      'スマホでもパソコンでも、開いてすぐ遊べる小さなゲーム置き場です。配信の合間やちょっとした息抜きに、ぜひ遊んでみてください。',
    githubLabel: 'GitHubを見る',
    creditNote: 'CC0素材・オリジナル制作 · Stream Playbox',
    closeLabel: '閉じる',
  },
};

function resolveBaseUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${relPath.replace(/^\/+/, '')}`;
}

function readBestScore(game: PortalPlayableGame, locale: Locale): string | null {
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

/** Point the tab icon at the same otter mascot used in the header and footer. */
function ensureOtterFavicon(): void {
  const href = resolveBaseUrl('portal/otter.svg');
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.type = 'image/svg+xml';
  link.href = href;
}

function renderPlayableCard(game: PortalPlayableGame, locale: Locale): string {
  const t = PORTAL_COPY[locale];
  const c = game.copy[locale];
  const href = resolveBaseUrl(game.route);
  const coverSrc = resolveBaseUrl(game.coverImage);
  const best = readBestScore(game, locale);

  return `
    <li class="game-item" data-size="${game.size}">
      <article class="game-card is-playable" aria-labelledby="title-${game.id}">
        <a class="card-cover-link" href="${href}" tabindex="-1" aria-hidden="true">
          <img class="card-cover" src="${coverSrc}" alt="" loading="lazy" />
        </a>
        <div class="card-body">
          <div class="card-meta">
            <span class="status-tag status-playable">${t.playableTag}</span>
            ${best ? `<span class="card-best">${t.bestLabel(best)}</span>` : ''}
          </div>
          <div class="card-text">
            <h3 class="card-title" id="title-${game.id}">${c.title}</h3>
            <p class="card-desc">${c.description}</p>
          </div>
          <div class="card-actions">
            <a class="btn-pill btn-play" href="${href}">${c.playLabel}</a>
            <button type="button" class="btn-pill btn-howto" data-howto="${game.id}">${c.howToLabel}</button>
          </div>
        </div>
      </article>
    </li>
  `;
}

function renderComingSoonCard(game: PortalGameEntry, locale: Locale): string {
  const t = PORTAL_COPY[locale];
  const c = game.copy[locale];
  const coverSrc = resolveBaseUrl(game.coverImage);

  // Display only: no link, no button, no focus stop, no stats or dates.
  return `
    <li class="game-item" data-size="${game.size}">
      <article class="game-card is-soon" aria-labelledby="title-${game.id}">
        <div class="card-cover-wrap">
          <img class="card-cover" src="${coverSrc}" alt="" loading="lazy" />
        </div>
        <div class="card-body">
          <div class="card-meta">
            <span class="status-tag status-soon">${t.soonTag}</span>
          </div>
          <div class="card-text">
            <h3 class="card-title" id="title-${game.id}">${c.title}</h3>
            <p class="card-desc">${c.description}</p>
          </div>
        </div>
      </article>
    </li>
  `;
}

class StreamPlayboxPortal {
  private root: HTMLElement;
  private locale: Locale = detectInitialLocale();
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
    ensureOtterFavicon();

    const cardsHtml = PORTAL_GAMES.map((game) =>
      game.status === 'playable'
        ? renderPlayableCard(game, this.locale)
        : renderComingSoonCard(game, this.locale),
    ).join('');
    const otterSrc = resolveBaseUrl('portal/otter.svg');

    this.root.innerHTML = `
      <header class="site-hero">
        <div class="hero-inner">
          <div class="hero-copy">
            <div class="hero-top-row">
              <div>
                <h1 class="site-title">${t.siteTitle}</h1>
                <p class="site-bio">${t.bioLine1}<br/>${t.bioLine2}</p>
              </div>
              <button type="button" class="lang-pill" id="portal-lang-btn" aria-label="Switch Language">${LOCALE_LABELS[this.locale]}</button>
            </div>
            <a class="hero-jump btn-pill" href="#games">${t.sectionTitle} ↓</a>
          </div>
          <div class="hero-art">
            <div class="hero-sign" aria-hidden="true">
              <span>${t.signLine1}</span>
              <span>${t.signLine2}</span>
            </div>
            <img class="hero-otter" src="${otterSrc}" alt="" />
          </div>
        </div>
        <div class="hero-ground" aria-hidden="true"></div>
      </header>

      <main class="games-stage" id="games">
        <div class="stage-inner">
          <h2 class="section-heading">${t.sectionTitle}</h2>
          <p class="section-lead">${t.sectionLead}</p>
          <p class="section-note">${t.sectionNote}</p>
          <ul class="games-list" id="portal-games-grid" aria-label="${t.listLabel}">
            ${cardsHtml}
          </ul>
        </div>
      </main>

      <footer class="site-footer">
        <div class="footer-inner">
          <img class="footer-otter" src="${otterSrc}" alt="" />
          <div class="footer-text">
            <h2 class="footer-title">${t.aboutTitle}</h2>
            <p class="footer-desc">${t.aboutDesc}</p>
            <div class="footer-links">
              <a class="footer-btn" href="https://github.com/jaylooloomi/stream-playbox" target="_blank" rel="noopener">${t.githubLabel}</a>
              <span class="footer-note">${t.creditNote}</span>
            </div>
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
      window.localStorage.setItem('pawty_locale', this.locale);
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
