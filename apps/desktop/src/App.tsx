import React, { useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { SavanoLogoDesktop } from './components/SavanoLogoDesktop';
import { getActiveSeason, type SeasonId } from '../../../src/utils/seasonal';
import type {
  CatalogAppEntry,
  DownloadProgressPayload,
  InstalledAppRecord,
  PlatformArtifact,
  PlatformInfo,
  StoreCatalog,
} from './types';

const DEFAULT_CATALOG_URL =
  'https://savanoo.github.io/savano-store/catalog/catalog.json';
const STORAGE_URL_KEY = 'savano_store_desktop_catalog_url';

type TabId = 'explore' | 'settings';
type FilterId = 'all' | 'desktop' | 'installed' | 'updates';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${mb.toFixed(1)} MB`;
}

function getTargetArtifact(
  entry: CatalogAppEntry,
  os: string,
): PlatformArtifact | null {
  if (!entry.platforms) return null;
  if (os === 'windows') return entry.platforms.windows ?? null;
  if (os === 'linux') return entry.platforms.linux ?? null;
  return entry.platforms.windows ?? entry.platforms.linux ?? null;
}

export const App: React.FC = () => {
  const [tab, setTab] = useState<TabId>('explore');
  const [filter, setFilter] = useState<FilterId>('all');
  const [search, setSearch] = useState('');
  const [catalogUrl, setCatalogUrl] = useState<string>(
    () => localStorage.getItem(STORAGE_URL_KEY) || DEFAULT_CATALOG_URL,
  );
  const [urlDraft, setUrlDraft] = useState(catalogUrl);

  const [catalog, setCatalog] = useState<StoreCatalog | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [platformInfo, setPlatformInfo] = useState<PlatformInfo>({
    os: 'windows',
    arch: 'x86_64',
    installRoot: '%LOCALAPPDATA%\\SavanoStore\\apps',
  });
  const [installedMap, setInstalledMap] = useState<Record<string, InstalledAppRecord>>({});
  const [progressMap, setProgressMap] = useState<Record<string, DownloadProgressPayload>>({});
  const [actionErrors, setActionErrors] = useState<Record<string, string>>({});
  const [expandedSha, setExpandedSha] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeSeason: SeasonId | null = useMemo(() => {
    const searchStr = typeof window !== 'undefined' ? window.location.search : '';
    return getActiveSeason(new Date(), searchStr);
  }, []);

  const refreshInstalled = async () => {
    try {
      const list = await invoke<InstalledAppRecord[]>('list_installed_apps');
      const next: Record<string, InstalledAppRecord> = {};
      for (const item of list) {
        next[item.packageId] = item;
      }
      setInstalledMap(next);
    } catch {
      // Fallback para preview fora do runtime Tauri (ex.: Playwright no Vite)
      setInstalledMap({});
    }
  };

  const loadCatalog = async (url = catalogUrl) => {
    setLoading(true);
    setCatalogError(null);
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as StoreCatalog;
      setCatalog(data);
    } catch {
      setCatalogError('Não foi possível conectar ao catálogo remoto da Savano Store.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void invoke<PlatformInfo>('get_platform_info')
      .then((info) => setPlatformInfo(info))
      .catch(() => {});
    void refreshInstalled();
    void loadCatalog(catalogUrl);

    let unlisten: (() => void) | undefined;
    void listen<DownloadProgressPayload>('store-download-progress', (event) => {
      const p = event.payload;
      setProgressMap((prev) => ({ ...prev, [p.packageId]: p }));
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  const handleInstallOrUpdate = async (app: CatalogAppEntry, artifact: PlatformArtifact) => {
    setActionErrors((prev) => {
      const copy = { ...prev };
      delete copy[app.packageId];
      return copy;
    });
    try {
      const record = await invoke<InstalledAppRecord>('install_or_update_app', {
        request: {
          packageId: app.packageId,
          name: app.name,
          versionName: artifact.versionName,
          url: artifact.url,
          sha256: artifact.sha256,
          sizeBytes: artifact.sizeBytes,
          format: artifact.format,
          executable: artifact.executable,
          launchArgs: artifact.launchArgs ?? [],
        },
      });
      setInstalledMap((prev) => ({ ...prev, [app.packageId]: record }));
      setNotice(`${app.name} v${artifact.versionName} instalado com SHA-256 verificado.`);
    } catch (err) {
      const msg = typeof err === 'string' ? err : 'Falha ao instalar aplicativo.';
      setActionErrors((prev) => ({ ...prev, [app.packageId]: msg }));
    } finally {
      setProgressMap((prev) => {
        const copy = { ...prev };
        delete copy[app.packageId];
        return copy;
      });
    }
  };

  const handleLaunch = async (app: CatalogAppEntry) => {
    try {
      await invoke('launch_app', { packageId: app.packageId });
      setNotice(`Iniciando ${app.name}...`);
    } catch (err) {
      const msg = typeof err === 'string' ? err : 'Não foi possível abrir o aplicativo.';
      setActionErrors((prev) => ({ ...prev, [app.packageId]: msg }));
    }
  };

  const handleUninstall = async (app: CatalogAppEntry) => {
    try {
      await invoke('uninstall_app', { packageId: app.packageId });
      setInstalledMap((prev) => {
        const copy = { ...prev };
        delete copy[app.packageId];
        return copy;
      });
      setNotice(`${app.name} removido deste dispositivo.`);
    } catch (err) {
      const msg = typeof err === 'string' ? err : 'Falha ao remover aplicativo.';
      setActionErrors((prev) => ({ ...prev, [app.packageId]: msg }));
    }
  };

  const handleCopySha = async (packageId: string, sha256: string) => {
    try {
      await navigator.clipboard.writeText(sha256);
      setCopiedId(packageId);
      setTimeout(() => setCopiedId((curr) => (curr === packageId ? null : curr)), 1800);
    } catch {
      // Clipboard indisponivel
    }
  };

  const apps = useMemo(() => {
    const list = catalog?.apps ?? [];
    const term = search.trim().toLowerCase();
    return list.filter((item) => {
      const artifact = getTargetArtifact(item, platformInfo.os);
      const installed = installedMap[item.packageId];
      const hasUpdate = Boolean(
        installed && artifact && installed.versionName !== artifact.versionName,
      );

      if (filter === 'desktop' && !artifact) return false;
      if (filter === 'installed' && !installed) return false;
      if (filter === 'updates' && !hasUpdate) return false;
      if (!term) return true;
      return (
        item.name.toLowerCase().includes(term) ||
        item.tagline.toLowerCase().includes(term) ||
        (item.category ?? '').toLowerCase().includes(term)
      );
    });
  }, [catalog, search, filter, installedMap, platformInfo.os]);

  const updatesCount = useMemo(() => {
    return (catalog?.apps ?? []).filter((item) => {
      const artifact = getTargetArtifact(item, platformInfo.os);
      const installed = installedMap[item.packageId];
      return Boolean(installed && artifact && installed.versionName !== artifact.versionName);
    }).length;
  }, [catalog, installedMap, platformInfo.os]);

  const handleSaveUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlDraft.trim();
    if (!trimmed.startsWith('https://')) {
      setNotice('Informe uma URL HTTPS válida para o catálogo.');
      return;
    }
    localStorage.setItem(STORAGE_URL_KEY, trimmed);
    setCatalogUrl(trimmed);
    void loadCatalog(trimmed);
    setNotice('Fonte do catálogo atualizada.');
  };

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <SavanoLogoDesktop size={36} animated showSeasonal season={activeSeason} />
          <div>
            <h1>Savano Store</h1>
            <p className="subtitle tabular">
              {platformInfo.os === 'windows' ? 'Windows' : platformInfo.os === 'linux' ? 'Linux' : platformInfo.os} • {platformInfo.arch}
            </p>
          </div>
        </div>

        <div className="tabs">
          <div role="tablist" aria-label="Navegação da loja" className="tabs">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'explore'}
            className={`tab-btn${tab === 'explore' ? ' active' : ''}`}
            onClick={() => setTab('explore')}
          >
            Explorar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'settings'}
            className={`tab-btn${tab === 'settings' ? ' active' : ''}`}
            onClick={() => setTab('settings')}
          >
            Ajustes
            {updatesCount > 0 && <span className="badge-count tabular">{updatesCount}</span>}
          </button>
          </div>
          <button
            type="button"
            className="refresh-btn"
            aria-label="Atualizar catálogo"
            onClick={() => void loadCatalog()}
            disabled={loading}
          >
            {loading ? <SavanoLogoDesktop size={18} animated /> : 'Sincronizar'}
          </button>
        </div>
      </header>

      <main className="content">
        {notice && (
          <div className="notice-banner" role="status" aria-live="polite">
            <span>{notice}</span>
            <button type="button" className="ghost-btn" onClick={() => setNotice(null)}>
              Dispensar
            </button>
          </div>
        )}

        {tab === 'explore' ? (
          <section aria-label="Catálogo de aplicativos">
            <div className="toolbar">
              <label className="search-wrap">
                <span className="sr-only">Buscar aplicativo</span>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar aplicativo ou categoria..."
                  className="search-input"
                />
              </label>

              <div className="filter-row" role="group" aria-label="Filtros do catálogo">
                {(
                  [
                    ['all', 'Todos'],
                    ['desktop', 'Disponíveis no PC'],
                    ['installed', 'Instalados'],
                    ['updates', `Atualizações (${updatesCount})`],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={filter === id}
                    className={`chip-btn tabular${filter === id ? ' active' : ''}`}
                    onClick={() => setFilter(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {catalogError && (
              <div className="error-banner" role="alert">
                <span>{catalogError}</span>
                <button type="button" className="btn-secondary" onClick={() => void loadCatalog()}>
                  Tentar novamente
                </button>
              </div>
            )}

            {loading && !catalog ? (
              <div className="apps-grid" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="skeleton-card" aria-hidden="true">
                    <div className="skel-row">
                      <div className="skel-icon" />
                      <div className="skel-lines">
                        <div className="skel-line w-45" />
                        <div className="skel-line w-85" />
                      </div>
                    </div>
                    <div className="skel-btn" />
                  </div>
                ))}
              </div>
            ) : apps.length === 0 ? (
              <div className="empty-box">
                <p>Nenhum aplicativo corresponde aos filtros selecionados.</p>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setFilter('all');
                    setSearch('');
                  }}
                >
                  Limpar filtros
                </button>
              </div>
            ) : (
              <div className="apps-grid">
                {apps.map((app) => {
                  const artifact = getTargetArtifact(app, platformInfo.os);
                  const installed = installedMap[app.packageId];
                  const progress = progressMap[app.packageId];
                  const hasUpdate = Boolean(
                    installed && artifact && installed.versionName !== artifact.versionName,
                  );
                  const pct =
                    progress && progress.totalBytes > 0
                      ? Math.min(1, progress.bytesReceived / progress.totalBytes)
                      : 0;
                  const shaOpen = Boolean(expandedSha[app.packageId]);
                  const activeSha = artifact?.sha256 ?? app.sha256;

                  return (
                    <article key={app.packageId} className="app-card">
                      <div className="app-card-top">
                        <img
                          src={app.iconUrl}
                          alt={`Ícone de ${app.name}`}
                          className="app-icon"
                          width={56}
                          height={56}
                        />
                        <div className="app-head">
                          <div className="app-title-row">
                            <h2>{app.name}</h2>
                            {installed && (
                              <span className="pill-installed tabular">
                                v{installed.versionName}
                              </span>
                            )}
                          </div>
                          <p className="app-tagline">{app.tagline}</p>
                        </div>
                      </div>

                      <div className="app-meta tabular">
                        <span>{app.category ?? 'Aplicativo'}</span>
                        <span>•</span>
                        {artifact ? (
                          <span>
                            PC v{artifact.versionName} ({artifact.format.toUpperCase()} • {formatBytes(artifact.sizeBytes)})
                          </span>
                        ) : app.apkUrl ? (
                          <span>Somente Android (APK v{app.versionName})</span>
                        ) : (
                          <span>Sem pacote para esta plataforma</span>
                        )}
                      </div>

                      {progress && (
                        <div className="progress-wrap" aria-live="polite">
                          <div className="progress-label tabular">
                            <span>
                              {progress.status === 'verifying'
                                ? 'Verificando SHA-256...'
                                : progress.status === 'installing'
                                  ? 'Instalando...'
                                  : `Baixando ${Math.round(pct * 100)}%`}
                            </span>
                            <span>{formatBytes(progress.bytesReceived)}</span>
                          </div>
                          <div className="progress-track">
                            <div
                              className="progress-fill"
                              style={{ transform: `scaleX(${Math.max(0.06, pct)})` }}
                            />
                          </div>
                        </div>
                      )}

                      {actionErrors[app.packageId] && (
                        <p className="inline-error" role="alert">
                          {actionErrors[app.packageId]}
                        </p>
                      )}

                      <div className="app-actions">
                        {installed ? (
                          <>
                            <button
                              type="button"
                              className="btn-primary"
                              onClick={() => void handleLaunch(app)}
                              disabled={Boolean(progress)}
                            >
                              Abrir
                            </button>
                            {hasUpdate && artifact && (
                              <button
                                type="button"
                                className="btn-warning"
                                onClick={() => void handleInstallOrUpdate(app, artifact)}
                                disabled={Boolean(progress)}
                              >
                                Atualizar
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn-danger"
                              onClick={() => void handleUninstall(app)}
                              disabled={Boolean(progress)}
                            >
                              Remover
                            </button>
                          </>
                        ) : artifact ? (
                          <button
                            type="button"
                            className="btn-primary"
                            onClick={() => void handleInstallOrUpdate(app, artifact)}
                            disabled={Boolean(progress)}
                          >
                            Instalar no PC
                          </button>
                        ) : app.apkUrl ? (
                          <a
                            href={app.apkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-secondary"
                          >
                            Baixar APK Android
                          </a>
                        ) : (
                          <button type="button" className="btn-secondary" disabled>
                            Pacote não publicado
                          </button>
                        )}

                        {activeSha && (
                          <button
                            type="button"
                            className="btn-secondary"
                            aria-expanded={shaOpen}
                            onClick={() =>
                              setExpandedSha((prev) => ({
                                ...prev,
                                [app.packageId]: !prev[app.packageId],
                              }))
                            }
                          >
                            SHA-256
                          </button>
                        )}
                      </div>

                      {shaOpen && activeSha && (
                        <div className="sha-box">
                          <code className="tabular">{activeSha}</code>
                          <button
                            type="button"
                            className="ghost-btn"
                            onClick={() => void handleCopySha(app.packageId, activeSha)}
                          >
                            {copiedId === app.packageId ? 'Copiado' : 'Copiar'}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <section className="settings-section" aria-label="Ajustes da loja">
            <div className="settings-card">
              <h2>Ambiente e Instalação</h2>
              <dl className="kv-list tabular">
                <div>
                  <dt>Sistema operacional</dt>
                  <dd>{platformInfo.os} ({platformInfo.arch})</dd>
                </div>
                <div>
                  <dt>Diretório isolado dos aplicativos</dt>
                  <dd>{platformInfo.installRoot}</dd>
                </div>
                <div>
                  <dt>Aplicativos instalados</dt>
                  <dd>{Object.keys(installedMap).length}</dd>
                </div>
              </dl>
            </div>

            <form className="settings-card" onSubmit={handleSaveUrl}>
              <h2>Fonte do Catálogo</h2>
              <label htmlFor="catalog-url-input" className="field-label">
                URL HTTPS do catalog.json
              </label>
              <input
                id="catalog-url-input"
                type="url"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                className="search-input"
              />
              <div className="form-actions">
                <button type="submit" className="btn-primary">
                  Salvar e sincronizar
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setUrlDraft(DEFAULT_CATALOG_URL);
                    localStorage.setItem(STORAGE_URL_KEY, DEFAULT_CATALOG_URL);
                    setCatalogUrl(DEFAULT_CATALOG_URL);
                    void loadCatalog(DEFAULT_CATALOG_URL);
                  }}
                >
                  Restaurar padrão
                </button>
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
};
