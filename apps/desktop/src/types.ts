export interface PlatformArtifact {
  url: string;
  sha256: string;
  sizeBytes: number;
  format: 'exe' | 'msi' | 'zip' | 'appimage' | 'tar.gz';
  executable: string;
  launchArgs?: string[];
  versionName: string;
  releasedAt?: string;
}

export interface CatalogAppEntry {
  packageId: string;
  name: string;
  tagline: string;
  description?: string;
  category?: string;
  iconUrl: string;
  versionName: string;
  versionCode?: number;
  abi?: string;
  apkUrl?: string;
  sizeBytes?: number;
  sha256?: string;
  signerSha256?: string;
  releasedAt: string;
  changelog: string[];
  platforms?: {
    windows?: PlatformArtifact;
    linux?: PlatformArtifact;
  };
}

export interface StoreCatalog {
  schemaVersion: number;
  storeName: string;
  updatedAt: string;
  apps: CatalogAppEntry[];
}

export interface InstalledAppRecord {
  packageId: string;
  name: string;
  versionName: string;
  executablePath: string;
  installDir: string;
  sha256: string;
  format: string;
  launchArgs: string[];
  installedAt: string;
}

export interface PlatformInfo {
  os: string;
  arch: string;
  installRoot: string;
}

export interface DownloadProgressPayload {
  packageId: string;
  status: 'downloading' | 'verifying' | 'installing' | 'done';
  bytesReceived: number;
  totalBytes: number;
}
