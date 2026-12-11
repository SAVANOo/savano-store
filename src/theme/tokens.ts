export const colors = {
  // Pure Ink & Ivory (Studio) base surfaces
  bg: '#050506',
  surface: '#121215',
  surfaceElevated: '#18181D',
  surfaceHighlight: '#1E1E24',
  border: '#232329',
  borderStrong: '#2E2E36',

  // Studio accents: Ivory, Emerald (success/verified) & Amber (warning/offline/updates)
  ivory: '#F8FAFC',
  ivoryMuted: 'rgba(248, 250, 252, 0.12)',
  emerald: '#22C55E',
  emeraldDeep: '#16A34A',
  emeraldMuted: 'rgba(34, 197, 94, 0.14)',

  warning: '#F59E0B',
  warningMuted: 'rgba(245, 158, 11, 0.14)',
  warningBorder: 'rgba(245, 158, 11, 0.35)',
  warningInk: '#09090B',

  gold: '#F59E0B',
  goldSoft: '#FBBF24',
  goldMuted: 'rgba(245, 158, 11, 0.14)',

  // Text hierarchy (WCAG AA >= 4.5:1)
  textPrimary: '#F8FAFC',
  textSecondary: '#A1A1AA',
  textMuted: '#9494A3',

  // Semantic
  danger: '#EF4444',
  dangerText: '#F87171',
  dangerMuted: 'rgba(239, 68, 68, 0.14)',
  info: '#38BDF8',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 8,
  inner: 10,
  md: 12,
  input: 12,
  lg: 16,
  xl: 20,
  card: 22,
  cardPadding: 12,
  pill: 999,
} as const;

export const tabularNums = {
  fontVariant: ['tabular-nums'],
} as const;
