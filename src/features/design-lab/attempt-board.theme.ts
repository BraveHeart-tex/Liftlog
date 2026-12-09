import { appFonts } from '@/src/theme/fonts';
import { getThemeColors, type AppColorScheme } from '@/src/theme/tokens';

// The prototype's view of the app theme: Board is the dark scheme and
// Scoresheet the light one. Only the board's lamp has a glow.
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

function fromScheme(scheme: AppColorScheme): AttemptBoardTheme {
  const colors = getThemeColors(scheme);
  const isBoard = scheme === 'dark';

  return {
    name: isBoard ? 'board' : 'scoresheet',
    background: colors.background,
    surface: colors.card,
    rule: colors.border,
    lit: colors.foreground,
    dimLarge: colors.dimLarge,
    dimSmall: colors.dimSmall,
    meta: colors.mutedForeground,
    lamp: colors.lamp,
    lampGlow: isBoard ? colors.lampGlow : null,
    removal: colors.danger,
    controlBorder: colors.controlBorder,
    primaryFill: colors.primary,
    primaryText: colors.primaryForeground,
    scrim: colors.scrim,
    statusBar: isBoard ? 'light' : 'dark'
  };
}

export const boardTheme = fromScheme('dark');

export const scoresheetTheme = fromScheme('light');

export const attemptBoardFonts = appFonts.sign;
