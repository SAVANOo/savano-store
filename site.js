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

export function isChristmasSeason(
  now = new Date(),
  search = typeof window !== 'undefined' ? window.location.search : ''
) {
  if (typeof search === 'string' && search.length > 0) {
    const params = new URLSearchParams(search);
    const override = params.get('season');
    if (override === 'christmas') return true;
    if (override === 'off') return false;
  }
  const month = now.getMonth();
  const day = now.getDate();
  return (month === 11 && day >= 1) || (month === 0 && day <= 6);
}

function createSvgElement(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, val] of Object.entries(attrs)) {
    el.setAttribute(key, String(val));
  }
  return el;
}

function injectSeasonalDecor() {
  if (typeof document === 'undefined') return;
  if (!isChristmasSeason()) return;

  const brandWrap = document.getElementById('brandLogoWrap');
  if (brandWrap && !brandWrap.querySelector('.seasonal-hat-svg')) {
    const hatSvg = createSvgElement('svg', {
      class: 'seasonal-hat-svg',
      width: '28',
      height: '20',
      viewBox: '0 0 28 20',
      fill: 'none',
      'aria-hidden': 'true',
      style: 'position:absolute;top:-7px;left:5px;pointer-events:none;',
    });
    hatSvg.append(
      createSvgElement('path', {
        d: 'M5 13C6.8 5.2 14.5 1.8 21.5 4C24.2 4.9 26 7.1 26.8 9.6L23.6 10.6C22.2 9.4 19.6 9.1 17.2 9.9L5 13Z',
        fill: '#DC2626',
      }),
      createSvgElement('path', {
        d: 'M10.5 11.7C13.2 7.5 18 5.6 22.8 6.1C24.6 7 26 8.3 26.8 9.6L23.6 10.6C21 9.5 16.5 9.8 10.5 11.7Z',
        fill: '#991B1B',
      }),
      createSvgElement('rect', {
        x: '3',
        y: '11.4',
        width: '18.5',
        height: '4.4',
        rx: '2.2',
        fill: '#F8FAFC',
        stroke: '#050506',
        'stroke-width': '1',
      }),
      createSvgElement('circle', {
        cx: '25.5',
        cy: '10.2',
        r: '2.6',
        fill: '#F8FAFC',
        stroke: '#050506',
        'stroke-width': '1',
      })
    );
    brandWrap.appendChild(hatSvg);
  }

  const heroSection = document.getElementById('heroSection');
  if (heroSection && !heroSection.querySelector('.seasonal-hero-stars')) {
    const starsSvg = createSvgElement('svg', {
      class: 'seasonal-hero-stars',
      width: '72',
      height: '48',
      viewBox: '0 0 72 48',
      fill: 'none',
      'aria-hidden': 'true',
    });
    starsSvg.append(
      createSvgElement('path', {
        d: 'M16 10L17.4 13.6L21 15L17.4 16.4L16 20L14.6 16.4L11 15L14.6 13.6Z',
        fill: '#FDE68A',
      }),
      createSvgElement('path', {
        d: 'M46 6L47.2 9.2L50.4 10.4L47.2 11.6L46 14.8L44.8 11.6L41.6 10.4L44.8 9.2Z',
        fill: '#F59E0B',
      }),
      createSvgElement('path', {
        d: 'M60 22L61.1 25.4L64.5 26.5L61.1 27.6L60 31L58.9 27.6L55.5 26.5L58.9 25.4Z M60 20V33 M53.5 26.5H66.5',
        stroke: '#FDE68A',
        'stroke-width': '1.2',
        'stroke-linecap': 'round',
      })
    );
    heroSection.appendChild(starsSvg);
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
    meta.textContent = [app.category, `v${app.versionName}`, formatBytes(Number(app.sizeBytes))]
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
    inspector.appendChild(createInspectorField('APK SHA-256', String(app.sha256 || 'N/A')));
    if (app.signerSha256) {
      inspector.appendChild(createInspectorField('SIGNER SHA-256', String(app.signerSha256)));
    }

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'inspector-copy-btn';
    copyBtn.textContent = 'Copiar SHA-256';
    copyBtn.addEventListener('click', async () => {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(String(app.sha256 || ''));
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

  renderPhonePreviewApps(apps);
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

function init() {
  if (typeof document === 'undefined') return;
  injectSeasonalDecor();
  initPhone3D();
  void loadCatalog();
}

init();
