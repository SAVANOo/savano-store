# Publicação de Apps na Savano Store

## Contrato do `catalog.json`

A Savano Store consome um JSON único (`catalog.json`) hospedado em qualquer servidor estático (GitHub Pages, GitHub Raw, Cloudflare R2, S3 ou servidor próprio).

Cada item de `apps[]` pode distribuir Android, Windows/Linux ou mais de uma plataforma. Os campos Android seguem o formato `release-manifest.json`; apps nativos-only não precisam declarar APK:

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | --- | --- |
| `packageId` | `string` | Sim | Identificador estável do app na loja (para Android, use o Application ID, ex.: `app.vocabulando`) |
| `name` | `string` | Sim | Nome de exibição do app |
| `tagline` | `string` | Sim | Subtítulo curto editorial |
| `iconUrl` | `string` | Sim | URL pública do ícone PNG/WebP |
| `versionName` | `string` | Sim | Versão semântica exibida (ex.: `1.4.0`) |
| `versionCode` | `number` | Android | Inteiro monotônico usado para detectar atualizações |
| `abi` | `string` | Android | `universal`, `arm64-v8a`, `armeabi-v7a` ou `x86_64` |
| `apkUrl` | `string` | Android | URL direta de download do `.apk` assinado |
| `sizeBytes` | `number` | Android | Tamanho exato do `.apk` em bytes |
| `sha256` | `string` | Android | Hash SHA-256 do APK em hex (64 caracteres) |
| `releasedAt` | `string` | Sim | Data ISO-8601 da release |
| `changelog` | `string[]` | Sim | Lista de novidades da versão |
| `description` | `string` | Não | Descrição longa exibida na tela de detalhes |
| `category` | `string` | Não | Categoria editorial (ex.: `Educação`, `Entretenimento`) |
| `minSdkVersion` | `number` | Não | API Level mínimo do Android |
| `platforms.windows` / `platforms.linux` | `object` | Desktop | Artefato com `url` HTTPS, `sha256`, `sizeBytes`, `format`, `executable` e `versionName`; `launchArgs` e `releasedAt` são opcionais |

Uma entrada deve conter os campos Android ou ao menos um artefato em `platforms`. A loja Android ignora entradas sem APK; o cliente desktop só oferece instalação quando há artefato para o sistema atual. Não publique URLs privadas ou hashes fictícios: o link precisa ser baixável pelos usuários da loja.

## Publicando uma nova versão

1. Gere o APK de release assinado no repositório do app (ex.: Vocabulando ou Savano Cine) junto com o `release-manifest.json`.
2. Faça upload do APK no GitHub Releases (ou seu servidor) e garanta que `apkUrl` aponta para o asset.
3. Rode o script de publicação para atualizar o `catalog.json` validando SHA-256 e `versionCode`:

```bash
node scripts/publish-release.mjs \
  --manifest ../vocabulando/dist/release-manifest.json \
  --apk ../vocabulando/dist/vocabulando-release.apk \
  --catalog catalog/catalog.json
```

4. Faça commit e push do `catalog/catalog.json` para o repositório/GitHub Pages configurado na aba **Atualizações / Config** da Savano Store.

## Publicando a linha desktop (Windows/Linux)

O `--manifest` acima só descreve a linha Android. Para registrar (ou atualizar) um artefato desktop sem tocar nos campos Android do app, use um **manifesto desktop** e o modo `--desktop-manifest`:

```json
{
  "packageId": "com.savanostore.app",
  "platform": "windows",
  "artifact": {
    "url": "https://github.com/SAVANOo/savano-store/releases/download/v1.1.3/savano-store-desktop-v1.1.3-windows-x64-portable.zip",
    "sha256": "6155ecf4f5e59eb5240084896d0d20667ffd15ec5ab00a6260d2cd9b5320905f",
    "sizeBytes": 4135573,
    "format": "zip",
    "executable": "savano-store-desktop.exe",
    "versionName": "1.1.3",
    "releasedAt": "2026-12-13T13:53:55Z"
  }
}
```

```bash
node scripts/publish-release.mjs --desktop-manifest dist/desktop-manifest.json --catalog catalog/catalog.json
```

Regras do artefato (`Rule 2.5`): `url` em HTTPS, `sha256` hex de 64 caracteres, `sizeBytes` > 0, `format` em `exe | msi | zip | appimage | tar.gz`, `executable` e `versionName` obrigatórios. O script valida tudo isso, preserva `apkUrl`/`versionCode`/`signerSha256` da linha Android e é idempotente (rodar de novo atualiza o mesmo artefato). Apps **desktop-only** funcionam do mesmo jeito: informe `name`, `tagline` e `iconUrl` no manifesto na primeira vez.

> **Atenção ao `format`:** o instalador do Savano Store Desktop sabe baixar, verificar SHA-256, extrair `zip` e executar binário único (`exe`/`appimage`). Um **instalador NSIS/Msi não é suportado** hoje — se o app distribui `*-setup.exe`, publique também um **zip portátil** e registre esse zip no catálogo (`format: "zip"`, `executable` do binário interno).

## Atualizando a própria Savano Store

Ao gerar uma nova versão da Savano Store com `scripts/build-store-release.ps1 -Publish`, o script já atualiza automaticamente o `catalog/catalog.json` **e** o link/versão da landing page (`index.html`) para quem for baixar pela primeira vez via GitHub Pages. Os cards do celular 3D em `index.html` também leem `./catalog/catalog.json` automaticamente; só ajuste `index.html` manualmente se mudar abas ou layout estrutural do app.

### Build no Windows: CMake com Ninja de caminhos longos (Rule 1.3)

O codegen C++ do React Native gera nomes de objeto com o caminho absoluto do projeto espelhado (ex.: `.../node_modules/react-native-safe-area-context/common/cpp/...`). No Windows isso ultrapassa os 260 caracteres e o Ninja empacotado no CMake 3.22.1 (padrão do AGP) falha com:

```text
ninja: error: Stat(...): Filename longer than 260 characters
```

O repositório resolve isso pelo config plugin `plugins/withSavanoReleaseConfig.js`, que grava `android.cmakeVersion=3.31.6` em `android/gradle.properties` (o `expo-modules-autolinking` propaga a versão para todos os submódulos). O `scripts/build-store-release.ps1` garante a presença do pacote instalando `cmake;3.31.6` no Android SDK a partir de `https://dl.google.com/android/repository/cmake-3.31.6-windows.zip` quando ele não existe — não é necessário `sdkmanager` manual.
