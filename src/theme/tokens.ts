import { themeColors } from '@/src/theme/colors.generated';

export type AppColorScheme = 'light' | 'dark';

const colorSchemes = themeColors;

export type ThemeColors = (typeof colorSchemes)[AppColorScheme];

export function getThemeColors(scheme: AppColorScheme) {
  return colorSchemes[scheme];
}
