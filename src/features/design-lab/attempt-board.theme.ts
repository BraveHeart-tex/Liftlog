// Prototype palette for the attempt board identity. It stays local until the
// identity is adopted, so the current app's global.css tokens are untouched.
export interface AttemptBoardTheme {
  name: 'board' | 'scoresheet';
  background: string;
  surface: string;
  rule: string;
  lit: string;
  dimLarge: string;
  dimSmall: string;
  meta: string;
  lamp: string;
  lampGlow: string | null;
  removal: string;
  controlBorder: string;
  primaryFill: string;
  primaryText: string;
  scrim: string;
  statusBar: 'light' | 'dark';
}

export const boardTheme: AttemptBoardTheme = {
  name: 'board',
  background: '#0C0D0E',
  surface: '#16181A',
  rule: '#2A2E33',
  lit: '#F2F2F0',
  dimLarge: '#6F7479',
  dimSmall: '#868B90',
  meta: '#8F949A',
  lamp: '#FFFCF2',
  lampGlow: '#FFF3D6',
  removal: '#F0565B',
  controlBorder: '#60656B',
  primaryFill: '#F2F2F0',
  primaryText: '#0C0D0E',
  scrim: 'rgba(0, 0, 0, 0.62)',
  statusBar: 'light'
};

export const scoresheetTheme: AttemptBoardTheme = {
  name: 'scoresheet',
  background: '#FAFAF8',
  surface: '#FFFFFF',
  rule: '#DADBD8',
  lit: '#111214',
  dimLarge: '#868A8F',
  dimSmall: '#6B7075',
  meta: '#5F646A',
  lamp: '#111214',
  lampGlow: null,
  removal: '#C8102E',
  controlBorder: '#8A8E93',
  primaryFill: '#111214',
  primaryText: '#FAFAF8',
  scrim: 'rgba(17, 18, 20, 0.36)',
  statusBar: 'dark'
};

export const attemptBoardFonts = {
  semiBold: 'BigShouldersText-SemiBold',
  bold: 'BigShouldersText-Bold',
  extraBold: 'BigShouldersText-ExtraBold'
} as const;

export const attemptBoardFontAssets = {
  [attemptBoardFonts.semiBold]: require('@/assets/fonts/big-shoulders-text/BigShouldersText_600SemiBold.ttf'),
  [attemptBoardFonts.bold]: require('@/assets/fonts/big-shoulders-text/BigShouldersText_700Bold.ttf'),
  [attemptBoardFonts.extraBold]: require('@/assets/fonts/big-shoulders-text/BigShouldersText_800ExtraBold.ttf')
};
