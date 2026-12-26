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
    siteTitle: string;
    bioLine1: string;
    bioLine2: string;
    signLine1: string;
    signLine2: string;
    sectionTitle: string;
    sectionLead: string;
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
    bioLine2: 'Making tiny chaotic browser games you can play right away.',
    signLine1: 'NO CATS',
    signLine2: 'ON DESK',
    sectionTitle: 'Play Right Now',
    sectionLead: 'No downloads needed—plays right in your phone or desktop browser.',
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
 * Handcrafted flat storybook SVG header:
 * Deep teal apartment study backdrop + Taipei 101 silhouette + crooked wooden "貓咪禁止上桌" sign
 * + big round peeking orange tabby cat whose warm cream body seamlessly becomes the game area!
 */
function buildPeekingCatHeroSvg(signLine1: string, signLine2: string): string {
  return `
    <svg class="hero-art-svg" viewBox="0 0 1200 290" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <!-- Subtle flat background study silhouettes (Taipei 101 & window houseplants, zero glow!) -->
      <g fill="#173531">
        <!-- Left potted leaves & window blinds silhouette -->
        <rect x="0" y="130" width="90" height="160"/>
        <ellipse cx="64" cy="118" rx="36" ry="20" transform="rotate(-24 64 118)"/>
        <ellipse cx="104" cy="136" rx="34" ry="18" transform="rotate(18 104 136)"/>
        <rect x="148" y="155" width="76" height="135" rx="4"/>
        <!-- Subtle Taipei 101 skyline silhouette on left-center -->
        <path d="M254 290 L254 166 L246 154 L256 154 L249 140 L259 140 L252 126 L262 126 L256 112 L268 112 L268 84 L272 84 L272 112 L284 112 L278 126 L288 126 L281 140 L291 140 L284 154 L294 154 L286 166 L286 290 Z"/>
        <!-- Right apartment bookshelves & lamp silhouette -->
        <rect x="920" y="118" width="94" height="172" rx="4"/>
        <rect x="1032" y="92" width="168" height="198" rx="4"/>
        <circle cx="965" cy="96" r="24"/>
      </g>

      <!-- Crooked hand-painted wooden warning sign: "貓咪禁止上桌" -->
      <g transform="translate(310 112) rotate(-5)">
        <rect x="52" y="72" width="14" height="86" rx="4" fill="#7c4e29"/>
        <rect x="0" y="0" width="122" height="78" rx="7" fill="#a86d3e"/>
        <rect x="0" y="0" width="122" height="10" rx="5" fill="#b97d4b"/>
        <!-- Little nail dots -->
        <circle cx="14" cy="14" r="3" fill="#6d4322"/>
        <circle cx="108" cy="14" r="3" fill="#6d4322"/>
        <text x="61" y="34" text-anchor="middle" fill="#3b2314" font-family="'Zen Maru Gothic', 'Noto Sans TC', sans-serif" font-size="18" font-weight="900">${signLine1}</text>
        <text x="61" y="60" text-anchor="middle" fill="#3b2314" font-family="'Zen Maru Gothic', 'Noto Sans TC', sans-serif" font-size="19" font-weight="900">${signLine2}</text>
      </g>

      <!-- Giant round warm-cream peeking Orange Tabby Cat seamlessly merging into the #f5e6c8 page body! -->
      <!-- Left & right rounded cat ears -->
      <path d="M584 128 C568 42, 622 24, 668 88 Z" fill="#f0b66b"/>
      <path d="M598 114 C588 66, 616 56, 646 92 Z" fill="#f3a492"/>
      <path d="M846 128 C862 42, 808 24, 762 88 Z" fill="#f0b66b"/>
      <path d="M832 114 C842 66, 814 56, 784 92 Z" fill="#f3a492"/>

      <!-- Main sweeping body curve merging edge-to-edge into the warm butter-cream stage (#f5e6c8) -->
      <path d="M0 244 C190 232, 390 228, 514 198 C550 104, 624 68, 715 68 C806 68, 880 104, 916 198 C1030 226, 1118 232, 1200 242 L1200 295 L0 295 Z" fill="#f5e6c8"/>

      <!-- Cheeky tipping mustard-yellow coffee mug sitting right beside the cat's right paw! -->
      <g transform="translate(946 184) rotate(14)">
        <path d="M36 14 C50 14, 50 40, 36 40" fill="none" stroke="#d49218" stroke-width="7.5" stroke-linecap="round"/>
        <rect x="0" y="6" width="38" height="44" rx="7" fill="#eab035"/>
        <ellipse cx="19" cy="8" rx="16" ry="4.5" fill="#4b2912"/>
        <circle cx="48" cy="-4" r="4" fill="#4b2912"/>
        <circle cx="60" cy="6" r="2.8" fill="#4b2912"/>
      </g>

      <!-- Soft ginger-apricot tabby forehead cap & cute 3 stripes -->
      <path d="M564 134 C592 80, 650 68, 715 68 C780 68, 838 80, 866 134 C826 116, 774 110, 715 110 C656 110, 604 116, 564 134 Z" fill="#f0b66b"/>
      <g fill="#de863c">
        <rect x="707" y="69" width="16" height="36" rx="8"/>
        <rect x="676" y="75" width="13" height="30" rx="6.5" transform="rotate(-10 682 90)"/>
        <rect x="741" y="75" width="13" height="30" rx="6.5" transform="rotate(10 747 90)"/>
      </g>

      <!-- Expressive cute face: espresso oval eyes, rosy cheeks, tiny pink nose & ω mouth -->
      <ellipse cx="648" cy="176" rx="13" ry="16" fill="#3e2a1e"/>
      <circle cx="644" cy="170" r="4.2" fill="#fffaf0"/>
      <ellipse cx="782" cy="176" rx="13" ry="16" fill="#3e2a1e"/>
      <circle cx="778" cy="170" r="4.2" fill="#fffaf0"/>

      <ellipse cx="604" cy="202" rx="22" ry="13" fill="#f29f8d" opacity="0.72"/>
      <ellipse cx="826" cy="202" rx="22" ry="13" fill="#f29f8d" opacity="0.72"/>

      <!-- Cream muzzle oval + pink triangle nose + cheeky cat smile -->
      <ellipse cx="715" cy="198" rx="46" ry="30" fill="#fff9ed"/>
      <path d="M706 186 L724 186 L715 196 Z" fill="#e87b7b"/>
      <path d="M715 196 C715 207, 698 210, 692 202 M715 196 C715 207, 732 210, 738 202" fill="none" stroke="#3e2a1e" stroke-width="4.2" stroke-linecap="round"/>

      <!-- Whiskers -->
      <g stroke="#b68a62" stroke-width="3.2" stroke-linecap="round">
        <line x1="576" y1="184" x2="532" y2="176"/>
        <line x1="574" y1="198" x2="528" y2="202"/>
        <line x1="854" y1="184" x2="898" y2="176"/>
        <line x1="856" y1="198" x2="902" y2="202"/>
      </g>

      <!-- Two chubby white cat paws resting casually on the rim -->
      <g>
        <ellipse cx="556" cy="240" rx="34" ry="20" fill="#fffaf0" stroke="#e4cfa9" stroke-width="3"/>
        <line x1="544" y1="226" x2="544" y2="238" stroke="#d9bc8c" stroke-width="3" stroke-linecap="round"/>
        <line x1="566" y1="226" x2="566" y2="238" stroke="#d9bc8c" stroke-width="3" stroke-linecap="round"/>

        <ellipse cx="872" cy="238" rx="34" ry="20" fill="#fffaf0" stroke="#e4cfa9" stroke-width="3"/>
        <line x1="860" y1="224" x2="860" y2="236" stroke="#d9bc8c" stroke-width="3" stroke-linecap="round"/>
        <line x1="882" y1="224" x2="882" y2="236" stroke="#d9bc8c" stroke-width="3" stroke-linecap="round"/>
      </g>
    </svg>
  `;
}

/** Cute little cat feet peeking out at the bottom edge of the cream area (just like kumao.app's bear feet!) */
function buildBottomPawsSvg(): string {
  return `
    <svg class="paws-bottom-svg" viewBox="0 0 1200 54" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect x="0" y="0" width="1200" height="22" fill="#f5e6c8"/>
      <path d="M0 20 Q600 32 1200 20 L1200 0 L0 0 Z" fill="#f5e6c8"/>
      <!-- Left tiny paw (centered in safe zone so visible on both desktop & mobile!) -->
      <g transform="translate(430 14)">
        <ellipse cx="32" cy="14" rx="28" ry="18" fill="#f5e6c8"/>
        <circle cx="20" cy="18" r="4.5" fill="#f29f8d"/>
        <circle cx="32" cy="21" r="4.5" fill="#f29f8d"/>
        <circle cx="44" cy="18" r="4.5" fill="#f29f8d"/>
      </g>
      <!-- Right tiny paw -->
      <g transform="translate(706 14)">
        <ellipse cx="32" cy="14" rx="28" ry="18" fill="#f5e6c8"/>
        <circle cx="20" cy="18" r="4.5" fill="#f29f8d"/>
        <circle cx="32" cy="21" r="4.5" fill="#f29f8d"/>
        <circle cx="44" cy="18" r="4.5" fill="#f29f8d"/>
      </g>
    </svg>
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

    const cardsHtml = PORTAL_GAMES.map((game) => {
      const c = game.copy[this.locale];
      const href = resolveBaseUrl(game.route);
      const coverSrc = resolveBaseUrl(game.coverImage);
      const best = readBestScore(game, this.locale);

      return `
        <article class="game-card ${game.featured ? 'is-featured' : ''}" data-game-id="${game.id}">
          <a class="card-cover-link" href="${href}" aria-label="${c.title}">
            <img class="card-cover" src="${coverSrc}" alt="${c.title}" />
          </a>
          <div class="card-body">
            <div>
              <div class="card-title-row">
                <h3 class="card-title">${c.title}</h3>
                ${best ? `<span class="card-best">${t.bestLabel(best)}</span>` : ''}
              </div>
              <p class="card-desc">${c.description}</p>
            </div>
            <div class="card-actions">
              <a class="btn-pill btn-play" href="${href}">${c.playLabel}</a>
              <button type="button" class="btn-pill btn-howto" data-howto="${game.id}">${c.howToLabel}</button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    this.root.innerHTML = `
      <header class="site-hero">
        <div class="hero-inner">
          <div class="hero-top-row">
            <div>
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

      <main class="games-stage">
        <div class="stage-inner">
          <h2 class="section-heading">${t.sectionTitle}</h2>
          <p class="section-lead">${t.sectionLead}</p>
          <div class="games-list" id="portal-games-grid">
            ${cardsHtml}
          </div>
        </div>
      </main>

      <div class="paws-bottom-wrap">
        ${buildBottomPawsSvg()}
      </div>

      <footer class="site-footer">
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
    if (!game) {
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
