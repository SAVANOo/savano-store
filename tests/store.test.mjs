import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { mergeManifestIntoCatalog } from '../scripts/publish-release.mjs';
import { signCatalogContent, verifyCatalogContent } from '../scripts/sign-catalog.mjs';
import { isChristmasSeason as isChristmasSeasonWeb, sanitizeHttpsUrl } from '../site.js';
import { isChristmasSeason as isChristmasSeasonMobile } from '../src/utils/seasonal.ts';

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

test('isChristmasSeason ativa exclusivamente entre 1 Dez e 6 Jan inclusive (mobile e web)', () => {
  const cases = [
    { date: new Date(2026, 10, 30, 12, 0), expected: false }, // 30 Nov
    { date: new Date(2026, 11, 1, 0, 1), expected: true },   // 1 Dez
    { date: new Date(2026, 11, 25, 12, 0), expected: true }, // 25 Dez
    { date: new Date(2027, 0, 1, 12, 0), expected: true },   // 1 Jan
    { date: new Date(2027, 0, 6, 23, 59), expected: true },  // 6 Jan
    { date: new Date(2027, 0, 7, 0, 0), expected: false },   // 7 Jan
  ];

  for (const { date, expected } of cases) {
    assert.equal(isChristmasSeasonMobile(date), expected, `mobile ${date.toDateString()}`);
    assert.equal(isChristmasSeasonWeb(date, ''), expected, `web ${date.toDateString()}`);
  }

  assert.equal(isChristmasSeasonWeb(new Date(2026, 6, 15), '?season=christmas'), true);
  assert.equal(isChristmasSeasonWeb(new Date(2026, 11, 25), '?season=off'), false);
});
