/** Locked tokens from SLIPBOOK_DESIGN.md. Light only. One action blue. */

const system =
  'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';

export const colors = {
  page: '#F7F9FC',
  surface: '#FFFFFF',
  ink: '#0B1F33',
  navy: '#163A5F',
  muted: '#5C6B7A',
  line: '#D7DEE6',
  action: '#1B6FBF',
  actionPress: '#155A9C',
  tint: '#E8F2FB',
  tintStrong: '#D2E6F6',
  danger: '#B42318',
  warning: '#B54708',
  ok: '#0F6B4C',
  white: '#FFFFFF',
} as const;

export const fonts = {
  sans: system,
  serif: system,
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
} as const;

export const space = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = 14;
