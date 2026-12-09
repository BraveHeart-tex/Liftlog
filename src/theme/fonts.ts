import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
  InstrumentSans_700Bold
} from '@expo-google-fonts/instrument-sans';

export const appFonts = {
  family: 'Instrument Sans',
  faces: {
    regular: 'InstrumentSans_400Regular',
    medium: 'InstrumentSans_500Medium',
    semiBold: 'InstrumentSans_600SemiBold',
    bold: 'InstrumentSans_700Bold'
  },
  // Big Shoulders Text: the sign numerals for titles, lift names and set values.
  sign: {
    semiBold: 'BigShouldersText-SemiBold',
    bold: 'BigShouldersText-Bold',
    extraBold: 'BigShouldersText-ExtraBold'
  }
} as const;

export const appFontAssets = {
  [appFonts.faces.regular]: InstrumentSans_400Regular,
  [appFonts.faces.medium]: InstrumentSans_500Medium,
  [appFonts.faces.semiBold]: InstrumentSans_600SemiBold,
  [appFonts.faces.bold]: InstrumentSans_700Bold,
  [appFonts.sign
    .semiBold]: require('@/assets/fonts/big-shoulders-text/BigShouldersText_600SemiBold.ttf'),
  [appFonts.sign
    .bold]: require('@/assets/fonts/big-shoulders-text/BigShouldersText_700Bold.ttf'),
  [appFonts.sign
    .extraBold]: require('@/assets/fonts/big-shoulders-text/BigShouldersText_800ExtraBold.ttf')
};
