/**
 * Script da landing page estática (GitHub Pages) da Savano Store.
 * Renderiza o catalog.json usando apenas DOM APIs seguras (textContent / createElement)
 * e validação estrita de URLs HTTPS, com inspetor de integridade SHA-256.
 */

const ALLOWED_HTTPS_HOSTS = new Set([
  'github.com',
  'raw.githubusercontent.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'savanoo.github.io',
]);

export function sanitizeHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_HTTPS_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exp;
  return `${value >= 100 || exp === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exp]}`;
}

const VALID_SEASONS = new Set([
  'christmas',
  'new-year',
  'carnival',
  'easter',
  'junina',
  'halloween',
]);

export function getEasterDate(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month, day);
}

function toDayIndex(date) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

export function getActiveSeason(
  now = new Date(),
  search = typeof window !== 'undefined' && typeof window.location !== 'undefined'
    ? window.location.search
    : ''
) {
  if (typeof search === 'string' && search.length > 0) {
    const params = new URLSearchParams(search);
    const override = params.get('season');
    if (override === 'off') return null;
    if (override && VALID_SEASONS.has(override)) return override;
  }

  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  if (month === 11 && day >= 1 && day <= 29) return 'christmas';
  if ((month === 11 && day >= 30) || (month === 0 && day <= 6)) return 'new-year';
  if (month === 5 && day >= 12 && day <= 29) return 'junina';
  if ((month === 9 && day >= 25) || (month === 10 && day <= 2)) return 'halloween';

  const dayIdx = toDayIndex(now);
  const easterIdx = toDayIndex(getEasterDate(year));

  if (dayIdx >= easterIdx - 51 && dayIdx <= easterIdx - 46) return 'carnival';
  if (dayIdx >= easterIdx - 3 && dayIdx <= easterIdx + 1) return 'easter';

  return null;
}

export function isChristmasSeason(now = new Date(), search = '') {
  return getActiveSeason(now, search) === 'christmas';
}

function createSvgElement(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, val] of Object.entries(attrs)) {
    el.setAttribute(key, String(val));
  }
  return el;
}

function buildBrandSeasonalSvg(season) {
  const svg = createSvgElement('svg', {
    class: 'seasonal-brand-svg',
    'data-season': season,
    width: '32',
    height: '22',
    viewBox: '0 0 32 22',
    fill: 'none',
    'aria-hidden': 'true',
    style: 'position:absolute;top:-8px;left:4px;pointer-events:none;',
  });

  if (season === 'christmas') {
    svg.append(
      createSvgElement('path', {
        d: 'M7 14C8.8 6.2 16.5 2.8 23.5 5C26.2 5.9 28 8.1 28.8 10.6L25.6 11.6C24.2 10.4 21.6 10.1 19.2 10.9L7 14Z',
        fill: '#DC2626',
      }),
      createSvgElement('path', {
        d: 'M12.5 12.7C15.2 8.5 20 6.6 24.8 7.1C26.6 8 28 9.3 28.8 10.6L25.6 11.6C23 10.5 18.5 10.8 12.5 12.7Z',
        fill: '#991B1B',
      }),
      createSvgElement('rect', {
        x: '5',
        y: '12.4',
        width: '18.5',
        height: '4.4',
        rx: '2.2',
        fill: '#F8FAFC',
        stroke: '#050506',
        'stroke-width': '1',
      }),
      createSvgElement('circle', {
        cx: '27.5',
        cy: '11.2',
        r: '2.6',
        fill: '#F8FAFC',
        stroke: '#050506',
        'stroke-width': '1',
      })
    );
  } else if (season === 'new-year') {
    svg.append(
      createSvgElement('path', {
        d: 'M24 3L25.4 6.6L29 8L25.4 9.4L24 13L22.6 9.4L19 8L22.6 6.6Z',
        fill: '#FDE68A',
      }),
      createSvgElement('path', {
        d: 'M24 1V15M17 8H31',
        stroke: '#F8FAFC',
        'stroke-width': '1.1',
        'stroke-linecap': 'round',
      }),
      createSvgElement('path', {
        d: 'M7 11C11.5 7.8 16.5 7 21 8.4',
        stroke: '#F59E0B',
        'stroke-width': '1.3',
        'stroke-linecap': 'round',
      })
    );
  } else if (season === 'carnival') {
    svg.append(
      createSvgElement('path', {
        d: 'M7 11C10 8 13.5 9 16 11C18.5 9 22 8 25 11C23 14 19.5 14.4 16 12.6C12.5 14.4 9 14 7 11Z',
        fill: '#18181D',
        stroke: '#F8FAFC',
        'stroke-width': '1.2',
        'stroke-linejoin': 'round',
      }),
      createSvgElement('circle', { cx: '11.5', cy: '11.2', r: '1.2', fill: '#F59E0B' }),
      createSvgElement('circle', { cx: '20.5', cy: '11.2', r: '1.2', fill: '#22C55E' })
    );
  } else if (season === 'easter') {
    svg.append(
      createSvgElement('path', {
        d: 'M12 15C10.5 9.2 11.4 4.8 13.4 4.6C15.1 4.4 16.1 8.4 15.6 13.2',
        fill: '#121215',
        stroke: '#F8FAFC',
        'stroke-width': '1.4',
        'stroke-linecap': 'round',
      }),
      createSvgElement('path', {
        d: 'M20 15C21.5 9.2 20.6 4.8 18.6 4.6C16.9 4.4 15.9 8.4 16.4 13.2',
        fill: '#121215',
        stroke: '#F8FAFC',
        'stroke-width': '1.4',
        'stroke-linecap': 'round',
      })
    );
  } else if (season === 'junina') {
    svg.append(
      createSvgElement('path', {
        d: 'M3 8Q16 13 29 8',
        stroke: '#9494A3',
        'stroke-width': '1',
        'stroke-linecap': 'round',
      }),
      createSvgElement('polygon', { points: '6,9 11,10 8.5,14.5', fill: '#F59E0B' }),
      createSvgElement('polygon', { points: '13.5,10.2 18.5,10.2 16,15', fill: '#22C55E' }),
      createSvgElement('polygon', { points: '21,10 26,9 23.5,14.5', fill: '#DC2626' })
    );
  } else if (season === 'halloween') {
    svg.append(
      createSvgElement('path', {
        d: 'M5 16H27L23.5 14L17 4.5L9.5 14Z',
        fill: '#27272A',
        stroke: '#F8FAFC',
        'stroke-width': '1.2',
        'stroke-linejoin': 'round',
      }),
      createSvgElement('path', {
        d: 'M9.5 14H23.5',
        stroke: '#F59E0B',
        'stroke-width': '2',
        'stroke-linecap': 'round',
      }),
      createSvgElement('rect', { x: '15', y: '12.9', width: '2.8', height: '2.2', fill: '#F59E0B' })
    );
  }

  return svg;
}

function buildHeroSeasonalSvg(season) {
  const svg = createSvgElement('svg', {
    class: 'seasonal-hero-stars',
    'data-season': season,
    width: '76',
    height: '48',
    viewBox: '0 0 76 48',
    fill: 'none',
    'aria-hidden': 'true',
  });

  if (season === 'christmas' || season === 'new-year') {
    svg.append(
      createSvgElement('path', {
        d: 'M16 10L17.4 13.6L21 15L17.4 16.4L16 20L14.6 16.4L11 15L14.6 13.6Z',
        fill: '#FDE68A',
      }),
      createSvgElement('path', {
        d: 'M46 6L47.2 9.2L50.4 10.4L47.2 11.6L46 14.8L44.8 11.6L41.6 10.4L44.8 9.2Z',
        fill: '#F59E0B',
      }),
      createSvgElement('path', {
        d: 'M62 22L63.1 25.4L66.5 26.5L63.1 27.6L62 31L60.9 27.6L57.5 26.5L60.9 25.4Z M62 20V33 M55.5 26.5H68.5',
        stroke: '#FDE68A',
        'stroke-width': '1.2',
        'stroke-linecap': 'round',
      })
    );
  } else if (season === 'carnival') {
    svg.append(
      createSvgElement('path', {
        d: 'M10 14C16 9 22 17 28 12',
        stroke: '#22C55E',
        'stroke-width': '1.6',
        'stroke-linecap': 'round',
      }),
      createSvgElement('path', {
        d: 'M34 10C40 15 46 7 52 12',
        stroke: '#F59E0B',
        'stroke-width': '1.6',
        'stroke-linecap': 'round',
      }),
      createSvgElement('path', {
        d: 'M46 22C52 17 58 25 64 20',
        stroke: '#F8FAFC',
        'stroke-width': '1.4',
        'stroke-linecap': 'round',
      })
    );
  } else if (season === 'easter') {
    svg.append(
      createSvgElement('path', {
        d: 'M48 10L49.2 13L52.2 14.2L49.2 15.4L48 18.4L46.8 15.4L43.8 14.2L46.8 13Z',
        fill: '#F8FAFC',
      }),
      createSvgElement('path', {
        d: 'M62 20L63 22.5L65.5 23.5L63 24.5L62 27L61 24.5L58.5 23.5L61 22.5Z',
        fill: '#9494A3',
      })
    );
  } else if (season === 'junina') {
    svg.append(
      createSvgElement('path', {
        d: 'M8 10Q40 20 70 10',
        stroke: '#9494A3',
        'stroke-width': '1.1',
        'stroke-linecap': 'round',
      }),
      createSvgElement('polygon', { points: '16,12 24,13.5 20,21', fill: '#F59E0B' }),
      createSvgElement('polygon', { points: '32,14.5 40,15 36,22.5', fill: '#22C55E' }),
      createSvgElement('polygon', { points: '48,14 56,12.8 52,20.5', fill: '#DC2626' })
    );
  } else if (season === 'halloween') {
    svg.append(
      createSvgElement('path', {
        d: 'M52 10A6 6 0 1 0 56.5 19.5A4.6 4.6 0 1 1 52 10Z',
        fill: '#FDE68A',
      }),
      createSvgElement('path', {
        d: 'M24 14L25 16.5L27.5 17.5L25 18.5L24 21L23 18.5L20.5 17.5L23 16.5Z',
        fill: '#F59E0B',
      })
    );
  }

  return svg;
}

function injectSeasonalDecor() {
  if (typeof document === 'undefined') return;
  const season = getActiveSeason();
  if (!season) return;

  const brandWrap = document.getElementById('brandLogoWrap');
  if (brandWrap && !brandWrap.querySelector('.seasonal-brand-svg')) {
    brandWrap.appendChild(buildBrandSeasonalSvg(season));
  }

  const heroSection = document.getElementById('heroSection');
  if (heroSection && !heroSection.querySelector('.seasonal-hero-stars')) {
    heroSection.appendChild(buildHeroSeasonalSvg(season));
  }
}

function createInspectorField(labelText, codeText) {
  const row = document.createElement('div');
  row.className = 'inspector-row';

  const label = document.createElement('span');
  label.className = 'inspector-label';
  label.textContent = labelText;

  const code = document.createElement('code');
  code.className = 'inspector-code';
  code.textContent = codeText;

  row.append(label, code);
  return row;
}

function renderCatalog(catalog) {
  const grid = document.getElementById('appsGrid');
  const status = document.getElementById('catalogStatus');
  if (!grid || !status) return;

  grid.replaceChildren();
  const apps = Array.isArray(catalog?.apps) ? catalog.apps : [];
  status.textContent = `${apps.length} app(s) verificado(s)`;

  for (const app of apps) {
    const card = document.createElement('article');
    card.className = 'app-card';

    const top = document.createElement('div');
    top.className = 'app-top';

    const safeIcon = sanitizeHttpsUrl(app.iconUrl);
    if (safeIcon) {
      const img = document.createElement('img');
      img.className = 'app-icon';
      img.src = safeIcon;
      img.alt = String(app.name || 'App');
      top.appendChild(img);
    }

    const info = document.createElement('div');
    const title = document.createElement('h3');
    title.className = 'app-name';
    title.textContent = String(app.name || '');

    const tagline = document.createElement('p');
    tagline.className = 'app-tagline';
    tagline.textContent = String(app.tagline || '');

    info.append(title, tagline);
    top.appendChild(info);

    const foot = document.createElement('div');
    foot.className = 'app-foot';

    const meta = document.createElement('span');
    meta.className = 'app-meta tabular';
    const nativeArtifact =
      app.platforms?.windows || app.platforms?.linux || null;
    const displayVersion = app.versionName || nativeArtifact?.versionName;
    const displaySize = app.apkUrl ? app.sizeBytes : nativeArtifact?.sizeBytes;
    meta.textContent = [app.category, displayVersion && `v${displayVersion}`, displaySize && formatBytes(Number(displaySize))]
      .filter(Boolean)
      .join(' • ');

    const actions = document.createElement('div');
    actions.className = 'app-actions';

    const inspector = document.createElement('div');
    inspector.className = 'inspector-panel';
    inspector.hidden = true;
    const inspectorId = `inspector-${String(app.packageId || 'app').replace(/[^a-zA-Z0-9_-]/g, '-')}`;
    inspector.id = inspectorId;

    inspector.appendChild(createInspectorField('PACKAGE ID', String(app.packageId || 'N/A')));
    const artifactHashes = [
      app.sha256 && app.apkUrl && ['APK SHA-256', app.sha256],
      app.platforms?.windows?.sha256 && ['Windows SHA-256', app.platforms.windows.sha256],
      app.platforms?.linux?.sha256 && ['Linux SHA-256', app.platforms.linux.sha256],
    ].filter(Boolean);
    for (const [label, hash] of artifactHashes) {
      inspector.appendChild(createInspectorField(label, hash));
    }
    if (app.signerSha256) {
      inspector.appendChild(createInspectorField('SIGNER SHA-256', String(app.signerSha256)));
    }
    const hashToCopy =
      app.sha256 ||
      app.platforms?.windows?.sha256 ||
      app.platforms?.linux?.sha256 ||
      '';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'inspector-copy-btn';
    copyBtn.textContent = 'Copiar SHA-256';
    copyBtn.addEventListener('click', async () => {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(String(hashToCopy));
        }
        copyBtn.textContent = 'SHA-256 copiado';
        setTimeout(() => {
          copyBtn.textContent = 'Copiar SHA-256';
        }, 2000);
      } catch {
        copyBtn.textContent = 'Selecione o hash acima';
      }
    });
    inspector.appendChild(copyBtn);

    const inspectBtn = document.createElement('button');
    inspectBtn.type = 'button';
    inspectBtn.className = 'app-inspect-btn';
    inspectBtn.setAttribute('aria-expanded', 'false');
    inspectBtn.setAttribute('aria-controls', inspectorId);
    inspectBtn.textContent = 'Inspecionar SHA-256';
    inspectBtn.addEventListener('click', () => {
      const nextOpen = inspector.hidden;
      inspector.hidden = !nextOpen;
      inspectBtn.setAttribute('aria-expanded', String(nextOpen));
      inspectBtn.textContent = nextOpen ? 'Ocultar SHA-256' : 'Inspecionar SHA-256';
    });
    actions.appendChild(inspectBtn);

    const safeWin = sanitizeHttpsUrl(app.platforms?.windows?.url);
    if (safeWin) {
      const winLink = document.createElement('a');
      winLink.className = 'app-dl';
      winLink.href = safeWin;
      winLink.target = '_blank';
      winLink.rel = 'noopener noreferrer';
      winLink.textContent = 'Windows';
      actions.appendChild(winLink);
    }

    const safeLinux = sanitizeHttpsUrl(app.platforms?.linux?.url);
    if (safeLinux) {
      const linuxLink = document.createElement('a');
      linuxLink.className = 'app-inspect-btn';
      linuxLink.href = safeLinux;
      linuxLink.target = '_blank';
      linuxLink.rel = 'noopener noreferrer';
      linuxLink.textContent = 'Linux';
      actions.appendChild(linuxLink);
    }

    const safeApk = sanitizeHttpsUrl(app.apkUrl);
    if (safeApk) {
      const link = document.createElement('a');
      link.className = 'app-dl';
      link.href = safeApk;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Baixar APK';
      actions.appendChild(link);
    }

    foot.append(meta, actions);
    card.append(top, foot, inspector);
    grid.appendChild(card);
  }

  renderPhonePreviewApps(apps.filter((app) => sanitizeHttpsUrl(app.apkUrl)));
}

function renderCatalogError(onRetry) {
  const grid = document.getElementById('appsGrid');
  const status = document.getElementById('catalogStatus');
  if (!grid || !status) return;

  status.textContent = 'Falha ao carregar catálogo';
  grid.replaceChildren();

  const box = document.createElement('div');
  box.className = 'error-state';

  const msg = document.createElement('p');
  msg.textContent = 'Não foi possível carregar o catálogo verificado agora.';

  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.className = 'retry-btn';
  retryBtn.textContent = 'Tentar novamente';
  retryBtn.addEventListener('click', onRetry);

  box.append(msg, retryBtn);
  grid.appendChild(box);
}

function renderPhonePreviewApps(apps) {
  const list = document.getElementById('phoneAppsList');
  if (!list || !apps.length) return;
  list.replaceChildren();

  apps.slice(0, 2).forEach((app) => {
    const card = document.createElement('div');
    card.className = 'phone-card';

    const top = document.createElement('div');
    top.className = 'phone-card-top';

    const safeIcon = sanitizeHttpsUrl(app.iconUrl);
    if (safeIcon) {
      const img = document.createElement('img');
      img.src = safeIcon;
      img.alt = '';
      top.appendChild(img);
    }

    const textWrap = document.createElement('div');
    const nameEl = document.createElement('strong');
    nameEl.textContent = String(app.name || '');
    const tagEl = document.createElement('span');
    const rawTag = String(app.tagline || '');
    tagEl.textContent = rawTag.length > 34 ? `${rawTag.slice(0, 34)}…` : rawTag;
    textWrap.append(nameEl, tagEl);
    top.appendChild(textWrap);

    const foot = document.createElement('div');
    foot.className = 'phone-card-foot tabular';
    const meta = document.createElement('span');
    meta.textContent = [app.category, `v${app.versionName}`].filter(Boolean).join(' • ');
    const btn = document.createElement('span');
    btn.className = 'phone-btn';
    btn.textContent = 'Instalar';
    foot.append(meta, btn);

    card.append(top, foot);
    list.appendChild(card);
  });
}

function initPhone3D() {
  const stage = document.getElementById('phone3d');
  if (!stage || typeof window === 'undefined') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let rotY = -14;
  let rotX = 4;
  let isDown = false;
  let moved = false;
  let startX = 0;
  let startY = 0;

  function applyRotation() {
    stage.style.transform = `rotateY(${rotY}deg) rotateX(${rotX}deg)`;
  }

  stage.addEventListener('pointerdown', (e) => {
    isDown = true;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    stage.classList.add('dragging');
    stage.setPointerCapture(e.pointerId);
  });

  stage.addEventListener('pointermove', (e) => {
    if (!isDown) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
    startX = e.clientX;
    startY = e.clientY;
    rotY += dx * 0.6;
    rotX = Math.max(-24, Math.min(24, rotX - dy * 0.35));
    applyRotation();
  });

  function stopDrag() {
    if (!isDown) return;
    isDown = false;
    stage.classList.remove('dragging');
    if (!moved) {
      const normalized = ((rotY % 360) + 360) % 360;
      rotY = normalized > 90 && normalized < 270 ? -14 : 166;
      rotX = 4;
      applyRotation();
    }
  }

  stage.addEventListener('pointerup', stopDrag);
  stage.addEventListener('pointercancel', stopDrag);
}

async function loadCatalog() {
  const status = document.getElementById('catalogStatus');
  if (status) status.textContent = 'Carregando catálogo...';
  try {
    const res = await fetch('./catalog/catalog.json', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    renderCatalog(data);
  } catch {
    renderCatalogError(() => {
      void loadCatalog();
    });
  }
}

export function detectVisitorOs(userAgent = '') {
  const ua = String(userAgent || '').toLowerCase();
  if (ua.includes('android')) return 'android';
  if (ua.includes('windows')) return 'windows';
  if (ua.includes('linux')) return 'linux';
  return 'windows';
}

const PLATFORM_DOWNLOADS = {
  windows: {
    label: 'Baixar v1.1.2 para Windows (.exe)',
    href: 'https://github.com/SAVANOo/savano-store/releases/download/v1.1.2/savano-store-desktop-v1.1.2-windows-x64-setup.exe',
  },
  android: {
    label: 'Baixar APK Android',
    href: 'https://github.com/SAVANOo/savano-store/releases/download/v1.0.1/savano-store-v1.0.1-universal.apk',
  },
  linux: {
    label: 'Ver opções Linux',
    href: 'https://github.com/SAVANOo/savano-store/releases',
  },
};

export function getPrimaryDownload(os) {
  const platform = Object.hasOwn(PLATFORM_DOWNLOADS, os) ? os : 'windows';
  return { platform, ...PLATFORM_DOWNLOADS[platform] };
}

function initPlatformDownloads() {
  if (typeof navigator === 'undefined') return;
  const os = detectVisitorOs(navigator.userAgent);
  const download = getPrimaryDownload(os);
  const primaryButton = document.getElementById('storePrimaryDownloadBtn');
  const primaryLabel = document.getElementById('storePrimaryDownloadLabel');
  const options = document.getElementById('storeDownloadOptions');
  if (!primaryButton || !primaryLabel || !options) return;

  primaryButton.href = download.href;
  primaryButton.dataset.platform = download.platform;
  primaryLabel.textContent = download.label;
  for (const option of options.querySelectorAll('[data-platform]')) {
    option.hidden = option.dataset.platform === download.platform;
  }
}

function init() {
  if (typeof document === 'undefined') return;
  injectSeasonalDecor();
  initPlatformDownloads();
  initPhone3D();
  void loadCatalog();
}

init();
