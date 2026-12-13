import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { mergeManifestIntoCatalog, mergePlatformArtifactIntoCatalog } from '../scripts/publish-release.mjs';
import { signCatalogContent, verifyCatalogContent } from '../scripts/sign-catalog.mjs';
import { filterDesktopCatalogApps } from '../apps/desktop/src/catalog.ts';
import {
  detectVisitorOs,
  getPrimaryDownload,
  getActiveSeason as getActiveSeasonWeb,
  getEasterDate as getEasterDateWeb,
  isChristmasSeason as isChristmasSeasonWeb,
  sanitizeHttpsUrl,
} from '../site.js';
import { filterAndroidCatalogApps } from '../src/utils/catalogPlatforms.ts';
import {
  getActiveSeason as getActiveSeasonMobile,
  getEasterDate as getEasterDateMobile,
  isChristmasSeason as isChristmasSeasonMobile,
} from '../src/utils/seasonal.ts';
import {
  buildUpdateNotification,
  buildUpdateSignature,
  findPendingUpdates,
  toInstalledSnapshot,
} from '../src/utils/updateNotifier.ts';

function createFixtureCatalog() {
  return {
    schemaVersion: 1,
    storeName: 'Savano Store',
    updatedAt: '2026-11-25T10:00:00Z',
    apps: [
      {
        packageId: 'app.vocabulando',
        name: 'Vocabulando',
        tagline: 'Domine novas palavras todos os dias',
        description: 'Estudo lexical offline.',
        category: 'Educação',
        iconUrl: 'https://raw.githubusercontent.com/SAVANOo/vocabulando/main/apps/mobile/assets/logo.png',
        versionName: '1.0.0',
        versionCode: 1,
        abi: 'arm64-v8a',
        apkUrl: 'https://github.com/SAVANOo/vocabulando/releases/download/v1.0.0/vocabulando.apk',
        sizeBytes: 27000000,
        sha256: '1'.repeat(64),
        signerSha256: '2'.repeat(64),
        releasedAt: '2026-11-25T10:00:00Z',
        minSdkVersion: 24,
        changelog: ['Versão inicial'],
      },
      {
        packageId: 'com.savanocine.app',
        name: 'Savano Cine',
        tagline: 'Streaming local e catálogo pessoal',
        description: 'Player pessoal.',
        category: 'Entretenimento',
        iconUrl: 'https://raw.githubusercontent.com/SAVANOo/savano-cine/main/public/icon-512.png',
        versionName: '1.0.0',
        versionCode: 10000,
        abi: 'arm64-v8a',
        apkUrl: 'https://github.com/SAVANOo/savano-cine/releases/download/v1.0.0/savano-cine.apk',
        sizeBytes: 1650000,
        sha256: '3'.repeat(64),
        signerSha256: '4'.repeat(64),
        releasedAt: '2026-11-25T10:00:00Z',
        minSdkVersion: 24,
        changelog: ['Versão inicial'],
      },
    ],
  };
}

test('catalog/catalog.json possui entradas válidas para todos os apps publicados', () => {
  const catalogPath = path.resolve('catalog/catalog.json');
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

  assert.equal(catalog.schemaVersion, 1);
  assert.ok(Array.isArray(catalog.apps));
  assert.ok(catalog.apps.length >= 2);

  const ids = catalog.apps.map((a) => a.packageId);
  assert.ok(ids.includes('app.vocabulando'));
  assert.ok(ids.includes('com.savanocine.app'));

  for (const app of catalog.apps) {
    if (!app.apkUrl) {
      assert.ok(app.platforms?.windows || app.platforms?.linux);
      continue;
    }
    assert.match(app.apkUrl, /^https:\/\//);
    assert.match(app.sha256, /^[a-f0-9]{64}$/);
    assert.match(app.signerSha256, /^[a-f0-9]{64}$/);
    assert.ok(Number.isInteger(app.versionCode) && app.versionCode > 0);
    assert.ok(Number.isInteger(app.sizeBytes) && app.sizeBytes > 0);
  }
});

test('mergeManifestIntoCatalog aceita release-manifest no formato Vocabulando/Savano Cine', () => {
  const catalog = createFixtureCatalog();
  const nextManifest = {
    packageId: 'app.vocabulando',
    name: 'Vocabulando',
    versionName: '1.1.0',
    versionCode: 2,
    minSdk: 24,
    abi: 'arm64-v8a',
    apkFileName: 'vocabulando-v1.1.0-arm64-v8a.apk',
    sizeBytes: 28000000,
    sha256: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    releasedAt: '2026-11-26T12:00:00Z',
    changelog: ['Nova versão 1.1.0'],
  };

  const updated = mergeManifestIntoCatalog(catalog, nextManifest, {
    releaseBaseUrl: 'https://github.com/SAVANOo/vocabulando/releases/download/v1.1.0',
  });

  const entry = updated.apps.find((a) => a.packageId === 'app.vocabulando');
  assert.equal(entry.versionCode, 2);
  assert.equal(
    entry.apkUrl,
    'https://github.com/SAVANOo/vocabulando/releases/download/v1.1.0/vocabulando-v1.1.0-arm64-v8a.apk'
  );
  assert.equal(entry.sha256, 'a'.repeat(64));
  assert.equal(entry.tagline, catalog.apps[0].tagline);
});

test('mergeManifestIntoCatalog bloqueia versionCode regressivo e sha256 inválido', () => {
  const catalog = createFixtureCatalog();

  assert.throws(
    () =>
      mergeManifestIntoCatalog(
        catalog,
        {
          ...catalog.apps[1],
          versionCode: 9999,
        },
        {}
      ),
    /versionCode regressivo/
  );

  assert.throws(
    () =>
      mergeManifestIntoCatalog(
        catalog,
        {
          ...catalog.apps[0],
          versionCode: 2,
          sha256: 'hash-invalido',
        },
        {}
      ),
    /sha256 inválido/
  );

  assert.throws(
    () =>
      mergeManifestIntoCatalog(
        catalog,
        {
          ...catalog.apps[0],
          versionCode: 2,
          iconUrl: 'http://example.com/icon.png',
        },
        {}
      ),
    /iconUrl deve usar HTTPS/
  );
});

test('signCatalogContent e verifyCatalogContent validam assinatura RSA-SHA256 e rejeitam adulteração', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const payload = JSON.stringify({ schemaVersion: 1, apps: [] });
  const signature = signCatalogContent(payload, privateKey);

  assert.equal(verifyCatalogContent(payload, signature, publicKey), true);
  assert.equal(verifyCatalogContent(`${payload} `, signature, publicKey), false);
});

test('landing page index.html e site.js seguem CSP estrita com font-src self, sem innerHTML e validam URLs HTTPS', () => {
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  const js = fs.readFileSync(path.resolve('site.js'), 'utf8');

  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /script-src 'self'/);
  assert.match(html, /font-src 'self'/);
  assert.doesNotMatch(js, /innerHTML/);

  assert.equal(
    sanitizeHttpsUrl('https://github.com/SAVANOo/savano-store/releases/download/v1.0.0/app.apk'),
    'https://github.com/SAVANOo/savano-store/releases/download/v1.0.0/app.apk'
  );
  assert.equal(sanitizeHttpsUrl('http://github.com/evil.apk'), null);
  assert.equal(sanitizeHttpsUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeHttpsUrl('https://evil-domain.example/app.apk'), null);
});

test('getEasterDate e getActiveSeason cobrem limites exatos das 6 datas anuais (incluindo móveis 2026/2027) e overrides', () => {
  // Páscoa 2026 = 5 Abr 2026; Páscoa 2027 = 28 Mar 2027
  const easter2026 = getEasterDateMobile(2026);
  assert.equal(easter2026.getFullYear(), 2026);
  assert.equal(easter2026.getMonth(), 3);
  assert.equal(easter2026.getDate(), 5);

  const easter2027 = getEasterDateWeb(2027);
  assert.equal(easter2027.getFullYear(), 2027);
  assert.equal(easter2027.getMonth(), 2);
  assert.equal(easter2027.getDate(), 28);

  const cases = [
    // Natal: 1 Dez – 29 Dez
    { date: new Date(2026, 10, 30), expected: null },
    { date: new Date(2026, 11, 1), expected: 'christmas' },
    { date: new Date(2026, 11, 25), expected: 'christmas' },
    { date: new Date(2026, 11, 29), expected: 'christmas' },

    // Ano Novo: 30 Dez – 6 Jan
    { date: new Date(2026, 11, 30), expected: 'new-year' },
    { date: new Date(2027, 0, 1), expected: 'new-year' },
    { date: new Date(2027, 0, 6), expected: 'new-year' },
    { date: new Date(2027, 0, 7), expected: null },

    // Carnaval 2026 (Páscoa 5 Abr - 51..-46 = 13 Fev – 18 Fev)
    { date: new Date(2026, 1, 12), expected: null },
    { date: new Date(2026, 1, 13), expected: 'carnival' },
    { date: new Date(2026, 1, 17), expected: 'carnival' },
    { date: new Date(2026, 1, 18), expected: 'carnival' },
    { date: new Date(2026, 1, 19), expected: null },

    // Carnaval 2027 (Páscoa 28 Mar - 51..-46 = 5 Fev – 10 Fev)
    { date: new Date(2027, 1, 4), expected: null },
    { date: new Date(2027, 1, 5), expected: 'carnival' },
    { date: new Date(2027, 1, 9), expected: 'carnival' },
    { date: new Date(2027, 1, 10), expected: 'carnival' },
    { date: new Date(2027, 1, 11), expected: null },

    // Páscoa 2026 (2 Abr – 6 Abr)
    { date: new Date(2026, 3, 1), expected: null },
    { date: new Date(2026, 3, 2), expected: 'easter' },
    { date: new Date(2026, 3, 5), expected: 'easter' },
    { date: new Date(2026, 3, 6), expected: 'easter' },
    { date: new Date(2026, 3, 7), expected: null },

    // Páscoa 2027 (25 Mar – 29 Mar)
    { date: new Date(2027, 2, 24), expected: null },
    { date: new Date(2027, 2, 25), expected: 'easter' },
    { date: new Date(2027, 2, 28), expected: 'easter' },
    { date: new Date(2027, 2, 29), expected: 'easter' },
    { date: new Date(2027, 2, 30), expected: null },

    // São João: 12 Jun – 29 Jun
    { date: new Date(2026, 5, 11), expected: null },
    { date: new Date(2026, 5, 12), expected: 'junina' },
    { date: new Date(2026, 5, 24), expected: 'junina' },
    { date: new Date(2026, 5, 29), expected: 'junina' },
    { date: new Date(2026, 5, 30), expected: null },

    // Halloween: 25 Out – 2 Nov
    { date: new Date(2026, 9, 24), expected: null },
    { date: new Date(2026, 9, 25), expected: 'halloween' },
    { date: new Date(2026, 9, 31), expected: 'halloween' },
    { date: new Date(2026, 10, 2), expected: 'halloween' },
    { date: new Date(2026, 10, 3), expected: null },
  ];

  for (const { date, expected } of cases) {
    assert.equal(getActiveSeasonMobile(date, ''), expected, `mobile ${date.toDateString()}`);
    assert.equal(getActiveSeasonWeb(date, ''), expected, `web ${date.toDateString()}`);
  }

  // Compatibilidade isChristmasSeason
  assert.equal(isChristmasSeasonMobile(new Date(2026, 11, 11), ''), true);
  assert.equal(isChristmasSeasonWeb(new Date(2026, 11, 30), ''), false);

  // Overrides via query string
  for (const season of ['christmas', 'new-year', 'carnival', 'easter', 'junina', 'halloween']) {
    assert.equal(getActiveSeasonMobile(new Date(2026, 7, 15), `?season=${season}`), season);
    assert.equal(getActiveSeasonWeb(new Date(2026, 7, 15), `?season=${season}`), season);
  }
  assert.equal(getActiveSeasonMobile(new Date(2026, 11, 25), '?season=off'), null);
  assert.equal(getActiveSeasonWeb(new Date(2026, 11, 25), '?season=off'), null);
});

test('detectVisitorOs identifica android, windows e linux e schema aceita apps nativos-only', () => {
  assert.equal(detectVisitorOs('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'windows');
  assert.equal(detectVisitorOs('Mozilla/5.0 (Linux; Android 15)'), 'android');
  assert.equal(detectVisitorOs('Mozilla/5.0 (X11; Ubuntu; Linux x86_64)'), 'linux');
  assert.equal(getPrimaryDownload('windows').label, 'Baixar v1.1.3 para Windows (.exe)');
  assert.equal(getPrimaryDownload('android').label, 'Baixar APK Android');
  assert.equal(getPrimaryDownload('linux').label, 'Ver opções Linux');

  const index = fs.readFileSync(path.resolve('index.html'), 'utf8');
  assert.match(index, /id="storePrimaryDownloadBtn"/);
  assert.match(index, /id="storeDownloadOptions"/);
  assert.match(index, /aria-label="Mostrar outras opções de download"/);
  assert.match(index, /Windows v1\.1\.3 \(\.exe\)/);

  const schema = JSON.parse(fs.readFileSync(path.resolve('catalog/catalog.schema.json'), 'utf8'));
  const appSchema = schema.definitions.CatalogAppEntry;
  assert.ok(appSchema.properties.platforms);
  assert.ok(schema.definitions.PlatformArtifact.properties.executable);
  assert.equal(appSchema.required.includes('apkUrl'), false);
  assert.ok(appSchema.anyOf.some((branch) => branch.required.includes('platforms')));
});

test('cada cliente lista apenas apps com artefato para a própria plataforma', () => {
  const shared = {
    packageId: 'com.savano.test',
    name: 'Test App',
    tagline: 'App multiplataforma',
    iconUrl: 'https://example.com/icon.png',
    versionName: '1.0.0',
    releasedAt: '2026-12-11T00:00:00Z',
    changelog: [],
  };
  const androidApp = {
    ...shared,
    versionCode: 1,
    abi: 'arm64-v8a',
    apkUrl: 'https://example.com/app.apk',
    sizeBytes: 100,
    sha256: 'a'.repeat(64),
  };
  const windowsApp = {
    ...shared,
    packageId: 'com.savano.windows',
    platforms: {
      windows: {
        url: 'https://example.com/app.exe',
        sha256: 'b'.repeat(64),
        sizeBytes: 200,
        format: 'exe',
        executable: 'app.exe',
        versionName: '1.0.0',
      },
    },
  };
  const linuxApp = {
    ...shared,
    packageId: 'com.savano.linux',
    platforms: {
      linux: {
        url: 'https://example.com/app.AppImage',
        sha256: 'c'.repeat(64),
        sizeBytes: 300,
        format: 'appimage',
        executable: 'app.AppImage',
        versionName: '1.0.0',
      },
    },
  };
  const multiplatformApp = {
    ...androidApp,
    packageId: 'com.savano.multiplatform',
    platforms: windowsApp.platforms,
  };
  const entries = [androidApp, windowsApp, linuxApp, multiplatformApp];

  assert.deepEqual(
    filterAndroidCatalogApps(entries).map((app) => app.packageId),
    ['com.savano.test', 'com.savano.multiplatform'],
  );
  assert.deepEqual(
    filterDesktopCatalogApps(entries, 'windows').map((app) => app.packageId),
    ['com.savano.windows', 'com.savano.multiplatform'],
  );
  assert.deepEqual(
    filterDesktopCatalogApps(entries, 'linux').map((app) => app.packageId),
    ['com.savano.linux'],
  );
  assert.deepEqual(filterDesktopCatalogApps(entries, 'android'), []);
});

test('o instalador Windows e o desinstalador usam o ícone Savano', () => {
  const configPath = path.resolve('apps/desktop/src-tauri/tauri.conf.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

  assert.equal(config.bundle.windows.nsis.installerIcon, 'icons/icon.ico');
  assert.equal(config.bundle.windows.nsis.uninstallerIcon, 'icons/icon.ico');
});

test('findPendingUpdates detecta apenas apps instalados com versão anterior (inclui a própria loja)', () => {
  const catalog = createFixtureCatalog();
  catalog.apps.push({
    packageId: 'com.savanostore.app',
    name: 'Savano Store',
    tagline: 'Loja',
    iconUrl: 'https://raw.githubusercontent.com/SAVANOo/savano-store/main/assets/icon.png',
    versionName: '1.0.2',
    versionCode: 10002,
    abi: 'universal',
    apkUrl: 'https://github.com/SAVANOo/savano-store/releases/download/v1.0.2/app.apk',
    sizeBytes: 100,
    sha256: '5'.repeat(64),
    releasedAt: '2026-11-25T10:00:00Z',
    changelog: ['x'],
  });

  const snapshot = { 'app.vocabulando': 1, 'com.savanocine.app': 10000 };

  const pending = findPendingUpdates(catalog, snapshot, 10001);
  assert.deepEqual(
    pending.map((p) => p.packageId),
    ['com.savanostore.app'],
  );

  const notInstalled = findPendingUpdates(catalog, {}, 10002);
  assert.deepEqual(notInstalled, []);

  const outdated = findPendingUpdates(catalog, { 'com.savanocine.app': 9999 }, 10002);
  assert.deepEqual(
    outdated.map((p) => `${p.packageId}@${p.versionCode}`),
    ['com.savanocine.app@10000'],
  );
  assert.equal(outdated[0].currentVersionCode, 9999);
});

test('buildUpdateSignature é estável e buildUpdateNotification resume até 3 apps', () => {
  const updates = [
    { packageId: 'b.app', name: 'Beta', versionName: '2.0.0', versionCode: 20, currentVersionCode: 10 },
    { packageId: 'a.app', name: 'Alfa', versionName: '1.5.0', versionCode: 15, currentVersionCode: 10 },
  ];

  assert.equal(buildUpdateSignature(updates), 'a.app@15|b.app@20');
  assert.equal(buildUpdateSignature([...updates].reverse()), 'a.app@15|b.app@20');
  assert.equal(buildUpdateSignature([]), '');

  assert.equal(buildUpdateNotification([]), null);
  const single = buildUpdateNotification([updates[1]]);
  assert.equal(single.title, '1 atualização disponível na Savano Store');
  assert.match(single.body, /Alfa v1\.5\.0/);

  const many = buildUpdateNotification([
    ...updates,
    { packageId: 'c.app', name: 'Gama', versionName: '3.0.0', versionCode: 30, currentVersionCode: 1 },
    { packageId: 'd.app', name: 'Delta', versionName: '4.0.0', versionCode: 40, currentVersionCode: 1 },
  ]);
  assert.equal(many.title, '4 atualizações disponíveis na Savano Store');
  assert.match(many.body, /e mais 1\.$/);
});

test('toInstalledSnapshot ignora apps ausentes e mantém versionCode numérico', () => {
  assert.deepEqual(
    toInstalledSnapshot({
      'app.vocabulando': { installed: true, versionCode: 10003, versionName: '1.0.3' },
      'com.savanocine.app': { installed: false, versionCode: null, versionName: null },
    }),
    { 'app.vocabulando': 10003 },
  );
  assert.deepEqual(toInstalledSnapshot(null), {});
});

test('serviço de check em background usa HTTPS, TaskManager e notificação local', () => {
  const service = fs.readFileSync(
    path.resolve('src/services/backgroundUpdateService.ts'),
    'utf8',
  );
  assert.match(service, /expo-background-task/);
  assert.match(service, /TaskManager\.defineTask/);
  assert.match(service, /Notifications\.scheduleNotificationAsync/);
  assert.match(service, /getSavedCatalogUrl/);
  assert.match(service, /BackgroundTask\.registerTaskAsync/);
  assert.doesNotMatch(service, /http:\/\//);
});

test('mergePlatformArtifactIntoCatalog registra a linha desktop sem perder a linha Android (Rule 2.5)', () => {
  const catalog = createFixtureCatalog();
  const androidBefore = catalog.apps.find((a) => a.packageId === 'app.vocabulando');

  const updated = mergePlatformArtifactIntoCatalog(catalog, {
    packageId: 'app.vocabulando',
    platform: 'windows',
    artifact: {
      url: 'https://github.com/SAVANOo/vocabulando/releases/download/desktop-v1.0.0/vocabulando-win-x64.zip',
      sha256: 'B'.repeat(64),
      sizeBytes: 42_000_000,
      format: 'zip',
      executable: 'Vocabulando.exe',
      versionName: '1.0.0',
      releasedAt: '2026-12-11T21:00:00Z',
    },
  });

  const entry = updated.apps.find((a) => a.packageId === 'app.vocabulando');
  // Linha Android intacta.
  assert.equal(entry.versionName, androidBefore.versionName);
  assert.equal(entry.apkUrl, androidBefore.apkUrl);
  assert.equal(entry.versionCode, androidBefore.versionCode);
  // Linha desktop criada e normalizada (sha256 minúsculo, campos da Rule 2.5).
  assert.deepEqual(Object.keys(entry.platforms.windows).sort(), [
    'executable',
    'format',
    'releasedAt',
    'sha256',
    'sizeBytes',
    'url',
    'versionName',
  ]);
  assert.equal(entry.platforms.windows.sha256, 'b'.repeat(64));
  assert.equal(entry.platforms.windows.executable, 'Vocabulando.exe');

  // Reexecução é idempotente e adiciona a segunda plataforma sem apagar a primeira.
  const again = mergePlatformArtifactIntoCatalog(updated, {
    packageId: 'app.vocabulando',
    platform: 'linux',
    artifact: {
      url: 'https://github.com/SAVANOo/vocabulando/releases/download/desktop-v1.0.0/vocabulando-x64.AppImage',
      sha256: 'c'.repeat(64),
      sizeBytes: 40_000_000,
      format: 'appimage',
      executable: 'vocabulando.AppImage',
      versionName: '1.0.0',
    },
  });
  const entryAgain = again.apps.find((a) => a.packageId === 'app.vocabulando');
  assert.ok(entryAgain.platforms.windows);
  assert.equal(entryAgain.platforms.linux.format, 'appimage');
});

test('mergePlatformArtifactIntoCatalog cria app desktop-only e valida o artefato', () => {
  const catalog = createFixtureCatalog();
  const desktopOnly = mergePlatformArtifactIntoCatalog(catalog, {
    packageId: 'com.savano.drivermanager',
    platform: 'windows',
    name: 'Driver Manager',
    tagline: 'Gerencie drivers',
    iconUrl: 'https://raw.githubusercontent.com/SAVANOo/driver-manager/main/app.ico',
    changelog: ['Primeira versão'],
    artifact: {
      url: 'https://github.com/SAVANOo/driver-manager/releases/download/v1.0.0/driver-manager-win-x64.zip',
      sha256: 'd'.repeat(64),
      sizeBytes: 64_579_157,
      format: 'zip',
      executable: 'DriverManager.exe',
      versionName: '1.0.0',
    },
  });

  const created = desktopOnly.apps.find((a) => a.packageId === 'com.savano.drivermanager');
  assert.equal(created.apkUrl, undefined);
  assert.equal(created.versionName, '1.0.0');
  assert.equal(created.platforms.windows.executable, 'DriverManager.exe');

  const badArtifact = (patch) => () =>
    mergePlatformArtifactIntoCatalog(createFixtureCatalog(), {
      packageId: 'app.vocabulando',
      platform: 'windows',
      artifact: {
        url: 'https://github.com/SAVANOo/vocabulando/releases/download/v1/app.zip',
        sha256: 'e'.repeat(64),
        sizeBytes: 10,
        format: 'zip',
        executable: 'App.exe',
        versionName: '1.0.0',
        ...patch,
      },
    });

  assert.throws(badArtifact({ url: 'http://insecure/app.zip' }), /HTTPS/);
  assert.throws(badArtifact({ sha256: 'not-hex' }), /sha256/);
  assert.throws(badArtifact({ sizeBytes: 0 }), /sizeBytes/);
  assert.throws(badArtifact({ format: 'dmg' }), /format/);
  assert.throws(badArtifact({ executable: '' }), /executable/);
  assert.throws(
    () =>
      mergePlatformArtifactIntoCatalog(createFixtureCatalog(), {
        packageId: 'app.vocabulando',
        platform: 'macos',
        artifact: {},
      }),
    /platform/
  );
});

test('catálogo embutido no APK também passa pelo filtro Android (apps nativos-only não aparecem no celular)', () => {
  const catalogPath = path.resolve('catalog/catalog.json');
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

  // O Driver Manager é desktop-only (só `platforms.windows`) e não deve existir
  // para o cliente Android — nem no catálogo remoto, nem no embutido no APK.
  const androidApps = filterAndroidCatalogApps(catalog.apps);
  const ids = androidApps.map((app) => app.packageId);
  assert.equal(ids.includes('com.savano.drivermanager'), false);
  for (const app of androidApps) {
    assert.match(app.apkUrl, /^https:\/\//);
    assert.ok(Number.isInteger(app.versionCode) && app.versionCode > 0);
  }

  // O fallback embutido precisa usar o mesmo parser do catálogo remoto.
  const service = fs.readFileSync(path.resolve('src/services/catalogService.ts'), 'utf8');
  assert.match(service, /function parseBundledCatalog\(\)/);
  assert.match(service, /catalog: parseBundledCatalog\(\)/);
  assert.doesNotMatch(service, /catalog: bundledCatalog as StoreCatalog/);
});

test('mergeManifestIntoCatalog preserva a linha desktop ao republicar o APK', () => {
  const catalog = createFixtureCatalog();
  const withDesktop = mergePlatformArtifactIntoCatalog(catalog, {
    packageId: 'app.vocabulando',
    platform: 'windows',
    artifact: {
      url: 'https://github.com/SAVANOo/vocabulando/releases/download/desktop-v1.0.0/vocabulando-win-x64.zip',
      sha256: 'f'.repeat(64),
      sizeBytes: 42_000_000,
      format: 'zip',
      executable: 'Vocabulando.exe',
      versionName: '1.0.0',
    },
  });

  const afterAndroid = mergeManifestIntoCatalog(
    withDesktop,
    {
      packageId: 'app.vocabulando',
      name: 'Vocabulando',
      versionName: '1.1.0',
      versionCode: 2,
      abi: 'arm64-v8a',
      apkFileName: 'vocabulando-v1.1.0-arm64-v8a.apk',
      sizeBytes: 28_000_000,
      sha256: 'A'.repeat(64),
      releasedAt: '2026-11-26T12:00:00Z',
      changelog: ['Nova versão 1.1.0'],
    },
    { releaseBaseUrl: 'https://github.com/SAVANOo/vocabulando/releases/download/v1.1.0' },
  );

  const entry = afterAndroid.apps.find((a) => a.packageId === 'app.vocabulando');
  assert.equal(entry.versionCode, 2);
  assert.equal(entry.platforms.windows.executable, 'Vocabulando.exe');
  assert.equal(entry.platforms.windows.sha256, 'f'.repeat(64));
});

test('versão do desktop em index.html e site.js acompanha tauri.conf.json', () => {
  const tauri = JSON.parse(fs.readFileSync(path.resolve('apps/desktop/src-tauri/tauri.conf.json'), 'utf8'));
  const version = tauri.version;
  const index = fs.readFileSync(path.resolve('index.html'), 'utf8');
  const site = fs.readFileSync(path.resolve('site.js'), 'utf8');

  // Drift aqui já publicou link de setup de uma versão e rótulo de outra.
  assert.match(index, new RegExp(`savano-store-desktop-v${version}-windows-x64-setup\\.exe`));
  assert.match(index, new RegExp(`Windows v${version} \\(\\.exe\\)`));
  assert.match(index, new RegExp(`Baixar v${version} para Windows`));
  assert.match(site, new RegExp(`savano-store-desktop-v${version}-windows-x64-setup\\.exe`));
  assert.match(site, new RegExp(`Baixar v${version} para Windows`));
});
