# Kanban da Savano Store

Roteiro operacional do projeto. Cada entrega é quebrada em cartões pequenos, observáveis e testáveis, vinculados ao [backlog exploratório](backlog-exploratorio.md).

---

## Em andamento / Próximo Ciclo

Nenhum cartão em aberto. Todo o backlog exploratório foi executado até o Ciclo 8 — o próximo ciclo começa por uma nova entrada em [backlog-exploratorio.md](backlog-exploratorio.md).

---

## Concluído

### Ciclo 8 — Linha Desktop instalável no catálogo (`S8-01`)

| ID | Prioridade | Cartão | Resultado esperado / Critério de verificação |
| :--- | :--- | :--- | :--- |
| `S8-01` | P1 | **Registrar a linha Desktop (`v1.1.3`) no `catalog.json` com artefato instalável** | `platforms.windows` de `com.savanostore.app` aponta para `savano-store-desktop-v1.1.3-windows-x64-portable.zip` (`format: "zip"`, `executable: "savano-store-desktop.exe"`, `sizeBytes: 4135573`, `sha256: 6155ecf4…905f`), asset real da release `v1.1.3` cujo digest publicado pelo GitHub casa com o catálogo; `--desktop-manifest` preservou `apkUrl`/`versionCode`/`signerSha256` da linha Android `1.0.3`; catálogo no ar em `https://savanoo.github.io/savano-store/catalog/catalog.json`; o IDP compara por linha de distribuição (APK + desktop) e exibe `Store: v1.0.3 (OK)` na release mais recente, aceitando também `1.1.3` como versão registrada do repo. O bloqueio anterior (release `v1.1.2` só com `*-setup.exe` NSIS) foi resolvido publicando o zip portátil |

### Ciclo 7 — Savano Store Desktop (Tauri v2) & Contrato Multiplataforma

| ID | Prioridade | Cartão | Resultado esperado / Critério de verificação |
| :--- | :--- | :--- | :--- |
| `S7-01` | P0 | **Contrato Multiplataforma `platforms.{windows,linux}` no Catálogo** | `catalog/catalog.schema.json` e `tests/store.test.mjs` validam artefatos desktop retrocompatíveis (`schemaVersion: 1`, `apkUrl` opcional quando `platforms` existe) |
| `S7-02` | P0 | **Backend Rust Tauri v2 (`apps/desktop/src-tauri`)** | Download HTTPS com progresso, verificação `SHA-256`, extração segura anti-traversal, `launch_app` e `cargo test` verde (5 testes) |
| `S7-03` | P0 | **UI Desktop *Studio Ink* (`apps/desktop/src`)** | Explorar/Biblioteca, Instalar/Atualizar/Abrir/Desinstalar, inspetor SHA-256, motor sazonal multi-datas e tokens WCAG AA |
| `S7-04` | P0 | **Landing Multiplataforma (`index.html` + `site.js`) & Release Desktop** | Detecção de SO (Windows/Android/Linux), download direto do executável Windows e badges de plataforma; releases `v1.1.0` → `v1.1.2` publicados |
| `S7-05` | P1 | **`publish-release.mjs --desktop-manifest`: registro da linha desktop sem quebrar a Android** | `mergePlatformArtifactIntoCatalog` valida `url` HTTPS, `sha256` hex, `sizeBytes`, `format`, `executable` e `versionName`, preserva `apkUrl`/`versionCode`/`signerSha256` e é idempotente; apps desktop-only são criados com `name`/`tagline`/`iconUrl`; `npm test` cobre sucesso, segunda plataforma e rejeições |

### Ciclo 6 — Frontend Craft & Anti-AI-Slop (*Studio Ink / Savano Vault*)

| ID | Prioridade | Cartão | Resultado esperado / Critério de verificação |
| :--- | :--- | :--- | :--- |
| `S6-01` | P0 | **Documentação Visual (`docs/design-preview.html` + `docs/style-guide.md`)** | Paleta semântica (Esmeralda/Âmbar), raios concêntricos (`22/12/10`), Cubo Selado `stroke-dashoffset` e preview interativo Mobile/Web |
| `S6-02` | P0 | **Mobile Craft & Acessibilidade (`src/`)** | Tokens WCAG AA, `SavanoLogoAnimated` vetorial, `SkeletonAppCard`, remoção de `Pressable` aninhado, alvos `>= 44px`, `tabular-nums`, `KeyboardAvoidingView` |
| `S6-03` | P0 | **Landing Web *Studio Ink* (`index.html` + `site.js` + `assets/fonts/`)** | Fontes `.woff2` auto-hospedadas (`font-src 'self'`), inspetor SHA-256 sem `innerHTML`, skeletons sem CLS, 0 violações `axe-core` |

### Ciclo 4 — Auto-Atualização, Notificações em Background & Playbook

| ID | Prioridade | Cartão | Resultado esperado / Critério de verificação |
| :--- | :--- | :--- | :--- |
| `S4-01` | P1 | **Auto-Atualização da Savano Store (`scripts/build-store-release.ps1`)** | Script de build + manifest + `gh release` (`v1.0.0`, `v1.0.1`) e `com.savanostore.app` agora publicado no `catalog/catalog.json` com `signerSha256`, viabilizando o auto-update |
| `S4-02` | P2 | **Check Periódico em Background + Notificação Local** | `expo-background-task` (WorkManager, 12h) + `expo-notifications` local via `src/services/backgroundUpdateService.ts`; toggle em Ajustes, snapshot de versões instaladas no `StoreContext` e funções puras testadas em `src/utils/updateNotifier.ts` |

### Ciclo 2 & 3 & 5 — Segurança Zero Trust, Identidade Visual, UX & Engineering Playbook

| ID | Prioridade | Cartão | Resultado esperado / Critério de verificação |
| :--- | :--- | :--- | :--- |
| `S2-01` | P0 | **Validação de `packageArchiveInfo` no APK baixado** | Kotlin lê `AndroidManifest` via `getPackageArchiveInfo` e bloqueia divergência de `packageId` ou `versionCode` |
| `S2-02` | P0 | **Pinning de Certificado (`signerSha256`)** | Fingerprints reais extraídos do Vocabulando e Savano Cine; Kotlin valida `SigningInfo` contra catálogo e app instalado |
| `S2-03` | P0 | **Hardening HTTP/Redirect e Limite Estrito de Tamanho** | Allowlist GitHub + bloqueio de IPs privados/loopback + `https://` em release + abort imediato se exceder `sizeBytes` |
| `S2-04` | P1 | **Limpeza Automática Pós-Instalação & Histórico** | Remove `.apk` do cache ao confirmar instalação na volta ao app e registra em `installHistoryService` |
| `S2-06` | P1 | **Detecção de Compatibilidade (`minSdkVersion` e `ABI`)** | `getDeviceCapabilities()` bloqueia downloads incompatíveis antes de iniciar streaming |
| `S3-01` | P0 | **Ícone Oficial, Adaptive Icon e Splash Screen** | Assets gerados em Obsidian `#090B0E` + Esmeralda `#10B981` + Dourado `#EAB308` |
| `S3-02` | P1 | **Busca, Filtros, Feedback & Configs do App** | Busca, filtros (`Todos`, `Atualizações`, `Instalados`), banner pós-instalação e botão `openAppSettings` |
| `S3-03` | P1 | **Acessibilidade, Galeria & Diagnóstico** | `accessibilityRole`/`accessibilityLabel`, suporte a `screenshots[]` e painel de saúde + histórico na aba Atualizações |
| `S4-03` | P1 | **Savano Engineering Playbook (`SAVANOo/playbook`) com Sync por PR** | `sync-targets.json`, `skills/` e `.github/workflows/sync-playbook.yml` configurados no repo privado |
| `S4-04` | P2 | **Assinatura RSA-SHA256 do `catalog.json` (`catalog.sig`)** | `scripts/sign-catalog.mjs` + `verifyCatalogSignature` no módulo Kotlin (`SHA256withRSA`) validados em testes |

### Ciclo 1 — Fundação, Módulo Nativo Kotlin, Segurança Base & Catálogo Real

| ID | Prioridade | Cartão | Resultado esperado / Critério de verificação |
| :--- | :--- | :--- | :--- |
| `S1-01` | P0 | **Contrato `catalog.json` compatível com Vocabulando & Savano Cine** | `catalog/catalog.json`, `catalog.schema.json` e `scripts/publish-release.mjs` validados |
| `S1-02` | P0 | **Módulo Nativo Kotlin (`SavanoInstallerModule`)** | `PackageManager`, streaming com `onDownloadProgress`, verificação SHA-256, `FileProvider` e `REQUEST_INSTALL_PACKAGES` |
| `S1-03` | P0 | **Identidade Visual Base & Cache Offline** | Tema Obsidian + Esmeralda/Dourado e cache em `AsyncStorage` |
| `S1-04` | P0 | **Hardening Inicial, Assinatura & Testes** | `SafeErrorBoundary`, `withSavanoReleaseConfig` (keystore externa + R8), `eslint` + `tsc` + `expo-doctor` + `npm test` |
| `S1-05` | P1 | **Publicação dos APKs v1.0.0 nas Releases do GitHub** | APKs do Vocabulando (`27350406` B) e Savano Cine (`1651471` B) publicados via `gh` e validados com HTTP 200 |
| `S1-06` | P1 | **GitHub Pages Ativo em `SAVANOo/savano-store`** | `https://savanoo.github.io/savano-store/catalog/catalog.json` no ar |
