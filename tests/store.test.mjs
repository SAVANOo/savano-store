import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { mergeManifestIntoCatalog } from '../scripts/publish-release.mjs';
import { signCatalogContent, verifyCatalogContent } from '../scripts/sign-catalog.mjs';
import { sanitizeHttpsUrl } from '../site.js';

test('catalog/catalog.json possui entradas válidas para Vocabulando e Savano Cine', () => {
  const catalogPath = path.resolve('catalog/catalog.json');
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

  assert.equal(catalog.schemaVersion, 1);
  assert.ok(Array.isArray(catalog.apps));
  assert.equal(catalog.apps.length, 2);

  const ids = catalog.apps.map((a) => a.packageId);
  assert.deepEqual(ids, ['app.vocabulando', 'com.savanocine.app']);

  for (const app of catalog.apps) {
    assert.match(app.apkUrl, /^https:\/\//);
    assert.match(app.sha256, /^[a-f0-9]{64}$/);
    assert.match(app.signerSha256, /^[a-f0-9]{64}$/);
    assert.ok(Number.isInteger(app.versionCode) && app.versionCode > 0);
    assert.ok(Number.isInteger(app.sizeBytes) && app.sizeBytes > 0);
  }
});

test('mergeManifestIntoCatalog aceita release-manifest no formato Vocabulando/Savano Cine', () => {
  const catalog = JSON.parse(fs.readFileSync(path.resolve('catalog/catalog.json'), 'utf8'));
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
  const catalog = JSON.parse(fs.readFileSync(path.resolve('catalog/catalog.json'), 'utf8'));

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

test('landing page index.html e site.js seguem CSP estrita, sem innerHTML e validam URLs HTTPS', () => {
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  const js = fs.readFileSync(path.resolve('site.js'), 'utf8');

  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /script-src 'self'/);
  assert.doesNotMatch(js, /innerHTML/);

  assert.equal(
    sanitizeHttpsUrl('https://github.com/SAVANOo/savano-store/releases/download/v1.0.0/app.apk'),
    'https://github.com/SAVANOo/savano-store/releases/download/v1.0.0/app.apk'
  );
  assert.equal(sanitizeHttpsUrl('http://github.com/evil.apk'), null);
  assert.equal(sanitizeHttpsUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeHttpsUrl('https://evil-domain.example/app.apk'), null);
});
