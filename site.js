/**
 * Script da landing page estática (GitHub Pages) da Savano Store.
 * Renderiza o catalog.json usando apenas DOM APIs seguras (textContent) e validação estrita de URLs HTTPS,
 * além de animar partículas sutis em canvas respeitando prefers-reduced-motion.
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

function initParticles() {
  const canvas = document.getElementById('bgCanvas');
  if (!canvas || typeof window === 'undefined') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let width = 0;
  let height = 0;
  const pointer = { x: -9999, y: -9999 };
  const nodes = [];
  const COUNT = 54;
  const LINK_DIST = 125;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;
  }

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  });

  for (let i = 0; i < COUNT; i += 1) {
    nodes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.42,
      vy: (Math.random() - 0.5) * 0.42,
      r: 1.2 + Math.random() * 1.4,
      accent: i % 3 === 0,
    });
  }

  function tick() {
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < nodes.length; i += 1) {
      const a = nodes[i];
      a.x += a.vx;
      a.y += a.vy;

      if (a.x < 0 || a.x > width) a.vx *= -1;
      if (a.y < 0 || a.y > height) a.vy *= -1;

      const distMouse = Math.hypot(pointer.x - a.x, pointer.y - a.y);
      const nearMouse = distMouse < 160;

      // Conexões constelação entre nós próximos
      for (let j = i + 1; j < nodes.length; j += 1) {
        const b = nodes[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < LINK_DIST) {
          const alpha = (1 - dist / LINK_DIST) * (nearMouse ? 0.28 : 0.1);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle =
            a.accent || nearMouse
              ? `rgba(34, 197, 94, ${alpha})`
              : `rgba(248, 250, 252, ${alpha * 0.7})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      if (nearMouse) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(pointer.x, pointer.y);
        ctx.strokeStyle = `rgba(34, 197, 94, ${(1 - distMouse / 160) * 0.3})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(a.x, a.y, nearMouse ? a.r + 0.8 : a.r, 0, Math.PI * 2);
      ctx.fillStyle =
        a.accent || nearMouse ? 'rgba(34, 197, 94, 0.75)' : 'rgba(248, 250, 252, 0.28)';
      ctx.fill();
    }

    window.requestAnimationFrame(tick);
  }

  window.requestAnimationFrame(tick);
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
    meta.className = 'app-meta';
    meta.textContent = [app.category, `v${app.versionName}`, formatBytes(Number(app.sizeBytes))]
      .filter(Boolean)
      .join(' • ');

    foot.appendChild(meta);

    const safeApk = sanitizeHttpsUrl(app.apkUrl);
    if (safeApk) {
      const link = document.createElement('a');
      link.className = 'app-dl';
      link.href = safeApk;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Baixar APK';
      foot.appendChild(link);
    }

    card.append(top, foot);
    grid.appendChild(card);
  }

  renderPhonePreviewApps(apps);
}

function renderPhonePreviewApps(apps) {
  const list = document.getElementById('phoneAppsList');
  if (!list || !apps.length) return;
  list.replaceChildren();

  apps.slice(0, 2).forEach((app, idx) => {
    const isUpdate = idx === 1;
    const card = document.createElement('div');
    card.className = 'phone-card';
    if (isUpdate) card.style.borderColor = '#22c55e';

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
    foot.className = 'phone-card-foot';
    const meta = document.createElement('span');
    meta.textContent = [app.category, `v${app.versionName}`].filter(Boolean).join(' • ');
    const btn = document.createElement('span');
    btn.className = isUpdate ? 'phone-btn green' : 'phone-btn';
    btn.textContent = isUpdate ? 'Atualizar' : 'Instalar';
    foot.append(meta, btn);

    card.append(top, foot);
    list.appendChild(card);
  });
}

function initPhone3D() {
  const stage = document.getElementById('phone3d');
  if (!stage || typeof window === 'undefined') return;

  // Preenche o corpo do celular e os cilindros das cameras com micro-camadas de 0.5px (zero linhas)
  const frontFace = stage.querySelector('.phone-front');
  for (let z = -8.5; z <= 8.5; z += 0.5) {
    const core = document.createElement('div');
    core.className = 'phone-core';
    core.style.transform = `translateZ(${z}px)`;
    stage.insertBefore(core, frontFace);
  }

  stage.querySelectorAll('.cam-island').forEach((island) => {
    const firstChild = island.firstChild;
    for (let z = -6; z <= -0.5; z += 0.5) {
      const layer = document.createElement('div');
      layer.className = 'cam-island-stack';
      layer.style.transform = `translateZ(${z}px)`;
      island.insertBefore(layer, firstChild);
    }
  });

  stage.querySelectorAll('.cam-bump').forEach((bump) => {
    const lens = bump.querySelector('.cam-lens');
    for (let z = -5.5; z <= -0.5; z += 0.5) {
      const ring = document.createElement('div');
      ring.className = 'cam-stack';
      ring.style.transform = `translateZ(${z}px)`;
      bump.insertBefore(ring, lens);
    }
  });

  let rotY = -18;
  let rotX = 5;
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
    rotX = Math.max(-28, Math.min(28, rotX - dy * 0.35));
    applyRotation();
  });

  function stopDrag() {
    if (!isDown) return;
    isDown = false;
    stage.classList.remove('dragging');
    if (!moved) {
      // Clique rápido gira frente <-> verso (3 câmeras)
      const normalized = ((rotY % 360) + 360) % 360;
      rotY = normalized > 90 && normalized < 270 ? -18 : 162;
      rotX = 5;
      applyRotation();
    }
  }

  stage.addEventListener('pointerup', stopDrag);
  stage.addEventListener('pointercancel', stopDrag);
}

async function init() {
  if (typeof document === 'undefined') return;
  initParticles();
  initPhone3D();
  const status = document.getElementById('catalogStatus');
  try {
    const res = await fetch('./catalog/catalog.json', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    renderCatalog(data);
  } catch {
    if (status) {
      status.textContent = 'Disponível via GitHub Pages';
    }
  }
}

void init();
