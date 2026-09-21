export const colors = {
  blotter: '#1F2A24',
  paper: '#F6F1E4',
  paperHi: '#FBF8F0',
  ink: '#152238',
  muted: '#4A453C',
  line: '#D4CCBA',
  margin: '#9C1C14',
  stamp: '#123D32',
  stampPressed: '#0C2B24',
  danger: '#9C1C14',
  warnInk: '#6B2A12',
  white: '#FBF8F0',
  // Back-compat aliases used by remaining screens until they move to stamp/line
  forest: '#123D32',
  forestPressed: '#0C2B24',
  chip: '#E8E0D0',
  surface: '#FBF8F0',
  warn: '#6B2A12',
  warnBg: '#F6F1E4',
} as const;

export const fonts = {
  sans: 'IBM Plex Sans',
  serif: 'IBM Plex Serif',
  mono: 'IBM Plex Mono',
} as const;

export const space = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = 2;
