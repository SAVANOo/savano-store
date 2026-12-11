# Savano Store — Style Guide (*Studio Ink / Savano Vault*)

Direção visual oficial da **Savano Store** (Mobile Android/Expo e Landing Web).

---

## 1. Princípio Estético: *Studio Ink / Savano Vault*

A Savano Store funciona como um cofre de distribuição direta de APKs assinados: fundo de tinta profunda (`#050506`), superfícies sólidas de alto contraste (`#121215`), tipografia precisa e verificação criptográfica explícita (SHA-256 + certificado de assinatura).

Sem brilho neon decorativo, sem partículas de fundo e sem rótulos redundantes.

---

## 2. Paleta Semântica (WCAG AA `>= 4.5:1`)

### Superfícies & Bordas
| Token | Hex / Valor | Uso |
| :--- | :--- | :--- |
| `bg` | `#050506` | Fundo principal das telas |
| `surface` | `#121215` | Cards, tab bar, containers |
| `surfaceElevated` | `#18181D` | Estado pressionado / elevado |
| `surfaceHighlight` | `#1E1E24` | Botões secundários, chips ativos |
| `border` | `#232329` | Borda padrão de cards |
| `borderStrong` | `#2E2E36` | Borda de inputs, botões fantasma |

### Acentos & Semântica Corrigida
| Token | Hex / Valor | Semântica |
| :--- | :--- | :--- |
| `ivory` | `#F8FAFC` | Ação primária neutra (`Instalar`), aba ativa |
| `emerald` | `#22C55E` | **Sucesso / Verificado / Online / Instalado** |
| `emeraldDeep` | `#16A34A` | Borda de sucesso / barra de verificação |
| `emeraldMuted` | `rgba(34, 197, 94, 0.14)` | Fundo de progresso / pill de categoria |
| `warning` (`gold`) | `#F59E0B` | **Aviso / Offline / Update Pendente / Permissão Android** |
| `warningMuted` | `rgba(245, 158, 11, 0.14)` | Fundo de cards de update / permissão |
| `warningBorder` | `rgba(245, 158, 11, 0.35)` | Borda sutil de aviso |
| `warningInk` | `#09090B` | Texto de alto contraste sobre badge/botão Âmbar |
| `danger` | `#EF4444` | Borda / ícone de erro crítico |
| `dangerText` | `#F87171` | Texto de erro/ação destrutiva sobre `#050506` ou `#121215` (`>= 4.5:1`) |
| `dangerMuted` | `rgba(239, 68, 68, 0.14)` | Fundo de banner de erro e botão `Limpar Cache` |

### Hierarquia de Texto
| Token | Hex | Contraste em `#121215` | Uso |
| :--- | :--- | :--- | :--- |
| `textPrimary` | `#F8FAFC` | `17.9:1` | Títulos, nomes de apps, valores principais |
| `textSecondary` | `#A1A1AA` | `7.3:1` | Taglines, descrições, subtítulos |
| `textMuted` | `#9494A3` | `6.1:1` | Metadados, versões, labels de seção |

---

## 3. Tipografia & `tabular-nums`

- **Web (`index.html`, `docs/design-preview.html`)**:
  - Display / UI: **Sora** (auto-hospedada em `assets/fonts/`, `font-src 'self'`).
  - Técnico / Hashes: **Fira Code** (auto-hospedada em `assets/fonts/`).
- **Mobile (`src/`)**:
  - UI: fonte padrão do sistema com pesos `600`, `700`, `800`.
  - Código / SHA-256 / `packageId`: `monospace`.
- **`tabular-nums`**: obrigatório em números dinâmicos (`v1.0.2`, `26.8 MB`, `42%`, `versionCode`, contadores de histórico e cache) usando `tabularNums` (`fontVariant: ['tabular-nums']` no RN e `font-variant-numeric: tabular-nums` no CSS).

---

## 4. Escala de Raios Concêntricos

Para manter alinhamento geométrico entre containers e elementos internos (`R_outer = R_inner + padding`):

| Token | Valor | Uso |
| :--- | :--- | :--- |
| `card` | `22px` | `AppCard`, cards da landing, painéis principais |
| `cardPadding` | `12px` | Padding interno de `AppCard` |
| `inner` | `10px` | `AppIcon` (`22 - 12 = 10`), preview de changelog |
| `input` | `12px` | Campos de busca e URL |
| `pill` | `999px` | Botões de ação, chips de filtro, badges |

---

## 5. Animação Assinatura: Cubo Selado (`stroke-dashoffset`)

O ícone da Savano Store representa um cofre isométrico selado por uma fita esmeralda (`M22.5 15L41.5 25V38`).
- **Mobile (`SavanoLogoAnimated.tsx`)**: utiliza `Animated.createAnimatedComponent(Path)` animando `strokeDashoffset` de `40` para `0` (com `strokeDasharray="40 40"`), com suporte a `size`, `loop` e respeito estrito a `AccessibilityInfo.isReduceMotionEnabled()`.
- **Web (`index.html`, `docs/design-preview.html`)**: animação CSS `@keyframes sealTrace` em `stroke-dashoffset`, desativada automaticamente em `@media (prefers-reduced-motion: reduce)`.

---

## 6. Checklist Anti-AI-Slop

- [x] Zero gradientes radiais ou glows neon difusos no fundo.
- [x] Zero partículas em `<canvas>` ou animações contínuas distrativas.
- [x] Zero eyebrows redundantes acima de títulos óbvios (`SAVANO`, `GERENCIAMENTO`).
- [x] Zero grade clichê de 3 cards simétricos na landing.
- [x] Zero `Pressable` aninhado no mobile (card e botão de ação são irmãos independentes).
- [x] Alvos táteis mínimos de `44x44px` em botões, chips, links de ação e controles de busca.
- [x] Zero `innerHTML` na web; CSP com `font-src 'self'` e zero CDNs externas.
